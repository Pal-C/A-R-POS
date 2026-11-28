# API Contract: Analytics report (009)

Every endpoint requires authentication. Errors use the project's DRF shape: field errors are
returned as `400 {"field": [...]}`.

| Method | Path | Permission |
|---|---|---|
| GET | `/api/reports/analytics/` | authenticated; cost figures need `catalog.view_product_cost` (spec FR-002) |

## Request

| Param | Type | Required | Notes |
|---|---|---|---|
| `date_from` | `YYYY-MM-DD` | yes | Store-local date, inclusive |
| `date_to` | `YYYY-MM-DD` | yes | Inclusive; ≥ `date_from` |
| `grouping` | `day` \| `month` \| `year` | no (default `day`) | |

Validation (400):

- `date_from` / `date_to`: "Choose dates between 2000 and 2099." (outside 2000-01-01..2099-12-31)
- `date_to`: "End date must be on or after the start date."
- `date_to`: "Choose a period of 5 years or less." (more than 1,827 days)
- `grouping`: "Daily view covers up to 92 days. Choose Monthly or Yearly, or a shorter
  period."
- `grouping`: "Monthly view covers up to 60 months. Choose Yearly or a shorter period."

## Response 200

All money values are strings with 2 decimals.

```json
{
  "date_from": "2026-11-01",
  "date_to": "2026-11-20",
  "grouping": "day",
  "summary": {
    "sales_revenue": "58420.00",
    "completed_transactions": 142,
    "gross_profit": "21350.00",
    "service_revenue": "9800.00",
    "service_orders": 28
  },
  "buckets": [
    {"start": "2026-11-01", "amount": "3200.00"}
  ],
  "top_products": [
    {"product_id": 7, "name": "BG66 Ultimax", "units_sold": 64, "revenue": "28800.00"}
  ],
  "stringing": {
    "orders": 28,
    "revenue": "9800.00",
    "direct_cost": "2100.00"
  },
  "revenue_mix": {
    "product_sales": "48620.00",
    "service_revenue": "9800.00"
  }
}
```

The response satisfies these rules:

- `summary.sales_revenue` = `revenue_mix.product_sales + revenue_mix.service_revenue` = the
  sum of `buckets[].amount`.
- `summary.completed_transactions` = completed sales count + `stringing.orders`.
- `summary.service_revenue` = `stringing.revenue` = the stringing revenue report's
  `net_revenue_after_refunds` for the same dates.
- `buckets` is in date order and has no gaps. Each `start` is the first date of the bucket that
  falls inside the range (for months and years, the 1st of the month or Jan 1, clamped to
  `date_from`).
- `top_products` has at most 5 rows, ordered by units desc, revenue desc, name.

`summary.gross_profit` and `stringing.direct_cost` are **omitted** (the keys are absent) unless
the user has `catalog.view_product_cost`.

Side effects: none. Query count: 5, plus authentication and permission loading.

## Required tests

- **Selectors** (`reports/tests/test_selectors.py`):
  - **Inclusion**: only COMPLETED sales count; DRAFT, PENDING_PAYMENT and CANCELLED do not.
  - **Dates**: a backdated sale counts on its `sale_date`; range boundaries are inclusive.
  - **Profit**: uses cost snapshots and the sale total after discount.
  - **Stringing**: counts orders by `paid_in_full_at` in Manila time (an order paid at
    23:30 Manila on Nov 30 is in November); excludes cancelled and unpaid orders; deducts
    refunds made after pickup.
  - **Agreement with the stringing report**: `service_revenue` equals `revenue_report(...)`'s
    `net_revenue_after_refunds`.
  - **Buckets**: day, month and year buckets include empty ones; partial first and last months
    are handled; amounts add up to `sales_revenue`.
  - **Best sellers**: top 5 ordering and tie-breaks.
  - **Empty period**: all zeros, `top_products` empty.
- **API** (`reports/tests/test_api.py`):
  - 401 unauthenticated; 200 for a user with no extra permissions, without the cost figures;
    cost figures present with `catalog.view_product_cost` and for a superuser;
  - 400 for each validation rule;
  - response shape;
  - `assertNumQueries` constant for 1 sale vs 50 sales.
- **Stringing regression**: the existing `revenue_report` tests still pass after the refactor
  (R2).
