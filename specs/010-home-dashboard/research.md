# Research: Home Dashboard

## R1. Reuse existing endpoints; one backend addition

| Section | Source | Requests |
|---|---|---|
| Sales Revenue, Transactions | `GET /api/reports/analytics/` for the selected period | 1 |
| Sales by day | `GET /api/reports/analytics/` for the last 7 days, `grouping=day` | 1 |
| Active Stringing, Ready for Pickup, "View all N" | `GET /api/stringing/orders/status-counts/` | 1 |
| Work queue | `GET /api/stringing/orders/?status=READY,IN_PROGRESS,RECEIVED&ordering=queue` | 1 |
| Stock alerts | `GET /api/inventory/out-of-stock/` and `/low-stock/`; the counts are their paginated `count` | 2 |

**Decision**: no new dashboard endpoint. Each section uses the endpoint its own page uses, so
figures match by construction (SC-001). Each section is also an independent query, so one
failure doesn't affect the others (FR-009).

The only backend change is a new stringing list ordering, `queue`. It sorts READY, then
IN_PROGRESS, then RECEIVED, then anything else; oldest first; then id. It is implemented with a
`Case` expression in `stringing.selectors.ORDERINGS`. The client can't produce this order with
the existing `status` ordering, which is alphabetical.

**Alternatives**: a combined `/api/dashboard/` endpoint (it would duplicate rules owned by three
apps and fail as a whole); three status-filtered requests for the queue (more requests, and the
client would have to merge them).

## R2. Period handling

Home reuses `PeriodPicker` and `period.ts` from 009, with URL parameters `from` and `to`.
Grouping doesn't matter for the cards, so Home requests the analytics report with
`fittingGrouping(from, to, 'day')`. Any valid period therefore loads, even one longer than 92
days.

The 7-day chart covers `addDays(today, -6)` to `today` in the store's time zone and ignores
the period.

## R3. Sharing 009 components

`BarChart`, `PeriodPicker`, `period.ts` and `chartMath.ts` stay in `features/analytics` and
are imported by `features/home`. They are already generic, and moving them would only churn
009's files.

## R4. Add Customer from Home

The button links to `/customers?new=1`. `CustomersPage` opens the Add dialog when it sees
`new=1` and removes the parameter at once (replace navigation). Reload or Back therefore
doesn't reopen the dialog.

## R5. Work-queue rows link to the order

The order ID links to `/stringing?order=<id>`, which already opens the order details dialog
on Services (007).
