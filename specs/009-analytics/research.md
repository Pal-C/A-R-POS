# Research: Reports & Analytics Screen

## R1. Where the report lives: a new read-only `reports` app

**Decision**: add a Django app `reports` with:

- `selectors.py`: `analytics_report(date_from, date_to, grouping)`;
- one view and one URL, `GET /api/reports/analytics/`.

It has no models and no migrations.

**Rationale**: the report combines `sales` and `stringing`. Putting it in either app would make
that app read the other's tables for a screen it doesn't own. A separate app keeps each domain
app responsible only for its own rules. The report reads them through query helpers that each
app exposes (R2).

**Alternatives**: `sales/selectors.py` (would make sales depend on stringing); extending the
existing stringing revenue report (it covers stringing only).

## R2. One recognition rule per domain, shared with existing reports

**Decision**: factor the existing rules into query helpers that both the old and new reports
call.

- **`sales.selectors.completed_sales(date_from, date_to)`**: sales with status COMPLETED and
  `sale_date` in the range. `sale_date` is the store-local business date (006 R3), and it
  includes backdated sales.
- **`stringing.selectors.recognized_orders(start, end)`**: not cancelled, with `paid_in_full_at`
  in the range.
- **`stringing.selectors.after_pickup_refunds(start, end)`**: the refund query that
  `revenue_report` already uses.

`revenue_report` is refactored to use the two stringing helpers. Its existing tests guard the
refactor.

**Rationale**: SC-004 requires Service Revenue to equal the stringing report's
`net_revenue_after_refunds` for the same dates. Sharing the querysets makes that hold by
construction, and a test asserts it.

## R3. Bucketing by day, month or year in the store's time zone

**Decision**: aggregate in the database, with one grouped query per source.

- **Sales**: `sale_date` is already a local date. Group it with `TruncMonth`/`TruncYear`, or by
  the date itself for days.
- **Stringing orders**: group by `paid_in_full_at` with
  `TruncDate`/`TruncMonth`/`TruncYear(..., tzinfo=store tz)`.
- **Refunds**: group by `payment_date` the same way.

The selector then builds the full list of buckets from `date_from` to `date_to`, including
empty buckets, in Python. A Monthly bucket for a range that starts mid-month covers only the
dates inside the range. The bucket's `start` is the first day of the month and its label is
the month.

**Query count**: 5 queries, whatever the range size:

1. sales per bucket (sum of totals and count);
2. sales cost (sum of quantity × `unit_cost_price`);
3. top products;
4. stringing orders per bucket (count, revenue, direct cost);
5. refunds per bucket.

A test asserts this count.

**Limits (FR-007)**: the range is at most 5 years (1,827 days). Day grouping allows at most 92
days, and month grouping at most 60 months. The request serializer enforces both, and the
frontend checks the same limits before sending.

## R4. Profit, revenue and best sellers

- **Product revenue**: Σ `Sale.total_amount`. This is after line and sale-level discounts,
  matching what the customer paid.
- **Product cost**: Σ `SaleItem.quantity × unit_cost_price`. The constitution requires these
  cost-price snapshots.
- **Service revenue**: Σ (service price + add-ons − discount) over recognized orders, minus
  refunds made after pickup (stringing FR-028).
- **Service cost**: Σ `direct_cost` over the same orders.
- **Est. gross profit**: (product revenue − product cost) + (service revenue − service cost).
- **Best sellers**: group `SaleItem`s of completed sales in the period by product. Each product
  gets units = Σ quantity and revenue = Σ (quantity × unit selling price − line discount). Order
  by units descending, then revenue descending, then name, and keep the top 5.

  Sale-level discounts are not spread across lines, because there's no allocation rule. Product
  revenue in a best-seller row can therefore be slightly higher than its share of the Sales
  Revenue card. The data model documents this.

## R5. Access

**Decision**: the endpoint requires authentication only. The view removes
`summary.gross_profit` and `stringing.direct_cost` from the response unless the user has
`catalog.view_product_cost`. This is the permission that already guards product cost prices,
and superusers ("Admin" in the app) have every permission.

The page renders those figures only when they are present, and so does the CSV. Hiding them in
the UI alone would leak them through the API. Best sellers never expose cost.

**Alternatives**: a new `reports` permission (one more thing to assign, and it would mean the
same as the existing one); `stringing.view_stringing_financials` for direct costs (two
permissions for one page section; the owner asked for one).

## R6. Export as CSV built in the browser

**Decision**: `analyticsCsv.ts` turns the same report JSON that the page shows into CSV. The
file has sections for Summary, Sales by period, Best-selling products, Stringing performance
and Revenue mix.

Details:

- UTF-8 with a BOM, so Excel shows ₱ correctly.
- Fields are RFC 4180 quoted.
- Cells that start with `=`, `+`, `-` or `@` get a `'` prefix to prevent CSV formula
  injection. Product names come from staff input.

The file is downloaded through a Blob and an object URL. The export always matches the screen,
and it needs no second endpoint and no new dependency.

**Alternatives**: a server-side CSV endpoint (duplicates serialization, and needs the auth
cookie for a download link); PDF (rejected in clarification).

## R7. Chart without a chart library

**Decision**: a small `BarChart` component made of CSS flex bars, with heights as a percentage
of the maximum.

- Amounts above the bars use the shared money formatter, abbreviated on narrow widths.
- The highest bar uses the navy token and is labelled "Highest". Colour is not the only cue
  (FR-019).
- A visually hidden `<table>` holds the same data for screen readers.

**Rationale**: one simple bar chart doesn't justify a charting dependency against the
300 KB-gzip budget. Bootstrap tokens already match the reference.

## R8. Period state and picker

**Decision**:

- **URL parameters**: `from`, `to` (YYYY-MM-DD) and `group` (`day`|`month`|`year`). Defaults
  are first of month → today (store time zone) with `day`, and defaults are left out of the
  URL, as on the other pages.
- **`PeriodPicker`**: a popover with two date fields, quick choices (Today, Last 7 days, This
  month, Last month, This year) and Apply.
- **Validation**: in a pure `period.ts`, shared with the request.
- **Grouping limit**: a grouping chip that would exceed its limit stays enabled. Choosing it
  shows the inline message from US2-3 instead of sending the request.

## R9. Checkout-path impact

None. The report is a separate read-only endpoint. It uses the existing `sale_date` and
`paid_in_full_at` indexes, and it takes no locks.
