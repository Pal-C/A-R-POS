# Feature Specification: Reports & Analytics Screen

**Feature Branch**: `009-analytics`

**Created**: 2026-11-28

**Status**: Clarified

**Input**: User description: "Now let's do the analytics screen. Use this as a reference."
The reference is **Analytics Home**: the "Reports & Analytics" page, subtitled "Sales, profit
and stringing performance for the selected period". It has:

- a date-range button ("NOV 1 – NOV 20, 2026") with Daily / Monthly / Yearly chips;
- an EXPORT REPORT button;
- four summary cards: Sales Revenue ("Cancelled sales excluded"), Completed Transactions,
  Est. Gross Profit ("Revenue minus recorded costs") and Service Revenue ("28 stringing
  orders");
- a "Sales by Day" bar chart with the highest bar highlighted;
- a ranked Best-Selling Products list (units sold and revenue);
- a Stringing Performance panel (Stringing Orders, Service Revenue, Direct Costs);
- a Revenue Mix bar (Product sales vs Service revenue).

## Overview

This feature adds the **Analytics** item to the sidebar, which features 004–008 left out (it
sits under Pre-Orders, as in the reference). It shows how the shop did over a chosen period,
using data that the sales (006) and stringing (002/007) features already record:

- completed sales with each line's selling price and cost-price snapshot;
- stringing orders with their service price, add-ons, discount and recorded direct cost.

Nothing on this page changes data. It reads from one new report the system computes for the
selected period. The amounts follow the existing recognition rules:

- a **sale** counts once it is completed (fully paid), on its business date;
- a **stringing order** counts once it is paid in full, on that date (the rule already used by
  the stringing revenue report).

Cancelled sales and cancelled stringing orders never count.

## Clarifications

### Session 2026-11-28

- Q: Who can open Analytics? → A: All signed-in staff can open the page and export. Est.
  Gross Profit and stringing Direct Costs are shown only to staff with the existing "Can view
  product cost" permission, which admins (superusers) have. Revised after the walkthrough, to
  follow the constitution's cost-visibility rule.
- Q: Is Sales Revenue total shop revenue or product sales only? → A: Total: product sales plus
  stringing service revenue, so it equals the Revenue Mix total. Completed Transactions and the
  Sales chart cover both in the same way.
- Q: What does EXPORT REPORT produce? → A: A CSV file (opens in Excel or Google Sheets).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See how the shop did this period (Priority: P1)

A manager opens Analytics. The page shows the current month to date, grouped by day. Four
cards show Sales Revenue, Completed Transactions, Est. Gross Profit and Service Revenue for that
period.

**Why this priority**: the headline numbers are why the page exists. They can be used without
the chart, the rankings or export.

**Independent Test**: seed completed, pending and cancelled sales and paid and unpaid stringing
orders across two months. Open Analytics. Check each card against hand-calculated figures for
the current month.

**Acceptance Scenarios**:

1. **Given** completed sales of ₱1,000 and ₱500 this month, a cancelled ₱800 sale and a
   ₱300 sale still awaiting payment, and no stringing orders, **When** Analytics opens,
   **Then** Sales Revenue shows ₱1,500 and Completed Transactions shows 2.
2. **Given** those two completed sales had item costs of ₱600 and ₱200, and two stringing
   orders paid in full this month totalling ₱900 with ₱250 recorded direct cost, **When** the
   page opens, **Then** Sales Revenue shows ₱2,400, Completed Transactions shows 4, Est. Gross
   Profit shows ₱1,350 ((1,500 − 800) + (900 − 250)), and Service Revenue shows ₱900 with
   "2 stringing orders".
3. **Given** no sales or paid stringing orders in the period, **When** the page opens,
   **Then** every card shows ₱0 or 0 and the panels show an empty message instead of blank
   space.
4. **Given** the report fails to load, **When** the page opens, **Then** an error message with
   a Retry button replaces the content.

---

### User Story 2 - Change the period and grouping (Priority: P1)

The manager picks a different date range, or switches between Daily, Monthly and Yearly. All
cards and panels update to the new period. The chart regroups by day, month or year.

**Why this priority**: a single fixed period is not useful for comparing weeks or months.

**Independent Test**: choose Nov 1–20, then Jan 1 – Nov 20 with Monthly, then Yearly. The
chart shows 20, 11 and 1 bars, and the totals match the seeded data.

**Acceptance Scenarios**:

1. **Given** the date-range button, **When** the manager picks Nov 1 – Nov 20, 2026, **Then**
   the button reads "Nov 1 – Nov 20, 2026" and every figure covers only those dates.
2. **Given** Daily is selected, **Then** the chart is titled "Sales by Day" and has one bar per
   date in the range, including ₱0 days. **Given** Monthly, **Then** it is titled "Sales by
   Month" with one bar per calendar month. **Given** Yearly, **Then** it is titled "Sales by
   Year".
3. **Given** a range longer than 92 days, **When** Daily is selected, **Then** the system asks
   the manager to choose Monthly or Yearly or a shorter range, instead of drawing an unreadable
   chart (FR-007).
4. **Given** an end date before the start date, **When** the manager tries to apply it,
   **Then** the range is not applied and an inline message explains why.
5. **Given** a chosen period and grouping, **When** the page is reloaded or the link shared,
   **Then** the same period and grouping are shown.

---

### User Story 3 - See sales over time and best sellers (Priority: P2)

The chart shows sales revenue per bucket. Each bar is labelled with its amount, and the highest
bar is highlighted. Best-Selling Products ranks the top products by units sold, showing units
and revenue.

**Why this priority**: trends and best sellers drive restocking decisions, but the headline
figures come first.

**Independent Test**: seed sales on three days and of five products. Check bar heights and
labels, the highlighted bar, and the ranking order.

**Acceptance Scenarios**:

1. **Given** daily revenue (sales plus stringing) of ₱3,200, ₱4,100 and ₱7,900, **When** the chart renders, **Then**
   each bar shows its amount and the ₱7,900 bar is highlighted.
2. **Given** products sold in quantities 64, 51, 23, 9 and 4, **When** the list renders,
   **Then** it shows the top five in that order, numbered 1–5, each with "N sold" and its
   revenue. The first place is highlighted.
3. **Given** two products with the same units sold, **Then** the one with higher revenue ranks
   first, then by name.
4. **Given** a cancelled sale of a product, **Then** that product's units and revenue exclude
   it.
5. **Given** a screen-reader user, **Then** the chart's data is also available as text (each
   bucket's label and amount).

---

### User Story 4 - Stringing performance and revenue mix (Priority: P2)

The Stringing Performance panel shows the number of stringing orders counted in the period,
their service revenue (after store-string discounts) and recorded direct costs. Revenue Mix
shows product sales against service revenue as one split bar with amounts.

**Why this priority**: the shop runs two lines of business, and this shows their balance.

**Independent Test**: seed paid, unpaid and cancelled stringing orders. Check the three numbers
and the mix proportions.

**Acceptance Scenarios**:

1. **Given** 28 stringing orders paid in full in the period, with ₱9,800 revenue after
   discounts and ₱2,100 direct cost, **Then** the panel shows 28, ₱9,800 and ₱2,100.
2. **Given** an order received in the period but not yet paid in full, **Then** it is not
   counted.
3. **Given** product sales of ₱46,250 and service revenue of ₱9,800, **Then** the mix bar
   splits about 83% / 17%, with both amounts listed.
4. **Given** both are ₱0, **Then** the bar shows as empty, without a division by zero.

---

### User Story 5 - Export the report (Priority: P3)

The manager clicks EXPORT REPORT and gets a file with the period's figures to keep or send to
the owner.

**Why this priority**: useful for record-keeping, but the page works on screen without it.

**Independent Test**: export for a seeded period. Check that the file matches the on-screen
figures.

**Acceptance Scenarios**:

1. **Given** a selected period, **When** the manager clicks EXPORT REPORT, **Then** a file
   downloads named with the period (for example `ace-rally-report-2026-11-01-to-2026-11-20`)
   containing the summary figures, every chart bucket, the best sellers, stringing performance
   and the revenue mix. The file is a CSV (UTF-8, opens in Excel and Google Sheets), and its
   figures are plain numbers with two decimals.
2. **Given** the export is in progress, **Then** the button shows a busy state and cannot be
   pressed twice.

---

### Edge Cases

- **Backdated sales** count on their business date, not on the day they were entered.
- **A sale cancelled after the period** no longer counts when the report is viewed again.
  Figures reflect the current state of records, not a snapshot.
- **Refunds on a completed stringing order after pickup** are subtracted from service revenue
  in the period of the refund, as in the existing stringing report.
- **Time zones**: dates are the store's local dates (Asia/Manila), not UTC.
- **Products later renamed or deactivated** still appear in best sellers under their current
  name.
- **Sale-level discounts** reduce revenue. Profit uses the sale total, not the undiscounted
  line prices.
- **Very large amounts** are formatted with thousands separators. Bar labels on narrow screens
  use a short form (for example ₱12.5k).
- **Ranges** are limited to 5 years, so the report stays fast.

## Requirements *(mandatory)*

### Functional Requirements

**Page and access**

- **FR-001**: The sidebar MUST show "Analytics" under Pre-Orders. The page title is "Reports &
  Analytics" and the subtitle "Sales, profit and stringing performance for the selected period".
- **FR-002**: Every signed-in staff member MUST be able to open Analytics and export.
  Signed-out users are refused. Est. Gross Profit (card and export) and stringing Direct Costs
  (panel and export) MUST be shown only to staff with the "Can view product cost" permission.
  Admins (superusers) have it. Without it, the server leaves these figures out of the
  response, and the page and export omit them.

**Period**

- **FR-003**: The default period MUST be the first of the current month to today, grouped
  Daily.
- **FR-004**: The date-range button MUST open a picker with a start and end date and quick
  choices: Today, Last 7 days, This month, Last month, This year.
- **FR-005**: Daily / Monthly / Yearly MUST set the chart grouping. Only one is active, styled
  as in the reference.
- **FR-006**: The period and grouping MUST be kept in the page address, so reload, Back and
  shared links restore them.
- **FR-007**: The system MUST reject dates outside 2000–2099, end-before-start and ranges over
  5 years. Daily grouping
  MUST be limited to 92 days, and Monthly grouping to 60 months.

**Figures**

- **FR-008**: **Sales Revenue** = product sales revenue (the total of completed sales whose
  business date is in the period) + service revenue (FR-011). It equals the Revenue Mix total.
  The caption reads "Cancelled sales excluded".
- **FR-009**: **Completed Transactions** = the number of those completed sales + the number of
  stringing orders counted in FR-011. The caption shows the period (for example
  "Nov 1 – Nov 20").
- **FR-010**: **Est. Gross Profit** = (product sales revenue − the cost-price snapshot × quantity
  of their lines) + (service revenue − stringing direct costs).
- **FR-011**: **Service Revenue** = revenue of stringing orders paid in full in the period:
  service price + add-ons − discount, less refunds made after pickup in the period. Its caption
  shows the order count ("28 stringing orders").
- **FR-012**: **Sales by Day/Month/Year** MUST show one bar per bucket in the period, including
  empty buckets, labelled with the amount. Each bucket's amount is that bucket's Sales Revenue
  (FR-008), so the bars add up to the card. The highest bar is highlighted (ties: the latest).
  The chart covers the selected period. The caption shows the grouping and currency (for
  example "Daily (₱)").
- **FR-013**: **Best-Selling Products** MUST list the top 5 products by units sold in completed
  sales in the period. Each shows rank, name, "N sold" and line revenue after line discounts.
  Ties are broken by revenue, then name.
- **FR-014**: **Stringing Performance** MUST show the order count (FR-011), service revenue and
  direct costs for the same orders.
- **FR-015**: **Revenue Mix** MUST show product sales revenue and service revenue as one split
  bar plus a legend with both amounts.

**States and quality**

- **FR-016**: The page MUST show loading placeholders, an error with Retry, and per-panel empty
  messages ("No sales in this period", "No stringing orders in this period").
- **FR-017**: Changing the period MUST keep the previous figures visible, dimmed, until the new
  ones arrive.
- **FR-018**: Amounts MUST use the peso sign and thousands separators, with no decimals on
  cards and panels.
- **FR-019**: The chart MUST have a text alternative listing each bucket, and colour MUST not
  be the only indicator of the highest bar.
- **FR-020**: EXPORT REPORT MUST download the selected period's report as CSV (US5), with a
  busy state.
- **FR-021**: Viewing the page and exporting MUST NOT change any data.

### Key Entities

- **Analytics report** (computed, not stored): period start and end, grouping, summary
  figures, chart buckets (label, start date, amount), top products (product, name, units,
  revenue), stringing figures (orders, revenue, direct cost), revenue mix.
- Read from existing records: **Sale** (status, business date, total), **Sale item**
  (quantity, selling price, cost-price snapshot, line discount), **Stringing order**
  (paid-in-full date, prices, add-ons, discount, direct cost), **Payment** (refunds after
  pickup).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a seeded data set, every figure on the page matches a hand calculation to the
  peso.
- **SC-002**: The page shows the figures within 1 second for a year's data (about 20,000
  sales).
- **SC-003**: A manager can switch from this month to last month and read the new Sales
  Revenue in under 10 seconds.
- **SC-004**: Service Revenue for any period equals the existing stringing revenue report's
  after-refunds total for the same dates.
- **SC-005**: The page passes automated accessibility checks, and the chart's data can be read
  by a screen reader.

## Assumptions

- Analytics is a read-only page for every signed-in staff member. Profit and cost figures follow
  the same permission as product cost prices elsewhere (FR-002).
- Sales still awaiting payment are excluded until completed, matching the stringing rule that
  revenue counts once paid in full.
- Pre-order deposits and payments are not counted. A pre-order is counted when it becomes a
  completed sale, if the shop records it that way.
- "Est." gross profit uses cost-price snapshots taken at sale time. It ignores overheads.
- No new data is stored. Figures are computed on demand.
- The "Synced" indicator and user badge in the reference are part of the existing app shell.
- The reference's "Last 7 days" chart caption and inconsistent sample numbers are
  illustrative. The chart follows the selected period (FR-012).
