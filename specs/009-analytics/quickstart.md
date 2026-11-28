# Quickstart: Reports & Analytics Screen

## Prerequisites

- The setup from feature 005's quickstart, with migrations applied (this feature adds none).
- One staff account with no extra permissions, and one admin (superuser) or a user with
  "Can view product cost".
- Seed data in November 2026:
  - completed, pending-payment and cancelled sales on several days;
  - one backdated sale;
  - at least six products sold in different quantities;
  - stringing orders: paid in full, unpaid, cancelled, and one completed order with a refund
    after pickup.

## Automated checks (all must pass)

```bash
cd backend && .venv/bin/python manage.py test && .venv/bin/ruff check . && .venv/bin/python manage.py makemigrations --check --dry-run
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

## Manual validation scenarios

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Sign in as the plain staff account; open Analytics from the sidebar (under Pre-Orders) | Page "Reports & Analytics"; period = this month to date; Daily active; no Est. Gross Profit card and no Direct Costs | FR-001–003 |
| 1b | Sign in as the admin | Est. Gross Profit and Direct Costs shown, and in the export | FR-002 |
| 2 | Compare the four cards with a hand calculation | Match to the peso; pending/cancelled sales and unpaid orders excluded | US1, SC-001 |
| 3 | Compare Service Revenue with `GET /api/stringing/reports/revenue/` for the same dates | Equal to `net_revenue_after_refunds` | SC-004 |
| 4 | Pick Nov 1 – Nov 20 | Button reads "Nov 1 – Nov 20, 2026"; chart has 20 bars, highest marked | US2-1, US3-1 |
| 5 | Pick Jan 1 – Nov 20, keep Daily | Inline message to choose Monthly/Yearly; no request sent | US2-3 |
| 6 | Switch to Monthly, then Yearly | "Sales by Month" with 11 bars; "Sales by Year" with 1 bar | US2-2 |
| 7 | Reload; press Back | Period and grouping restored | FR-006 |
| 8 | Choose a period with no data | ₱0 cards; "No sales in this period" panels | US1-3 |
| 9 | Export Report; open the file in Excel/Sheets | Figures match the screen; ₱ and names display correctly | US5 |
| 10 | Stop the backend; change period | Error with Retry; Retry works after restart | FR-016 |
| 11 | Narrow the window to phone width | Cards stack; chart labels abbreviate; no horizontal scroll | FR-018 |
