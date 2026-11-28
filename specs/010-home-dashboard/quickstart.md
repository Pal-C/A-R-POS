# Quickstart: Home Dashboard

## Prerequisites

- Feature 009's seed data: sales this month and stringing orders in every status.
- Products that are low on stock and out of stock.

## Automated checks (all must pass)

```bash
cd backend && .venv/bin/python manage.py test && .venv/bin/ruff check . && .venv/bin/python manage.py makemigrations --check --dry-run
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

## Manual validation scenarios

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Sign in | Home shows "Store overview", four cards, actions, chart, stock alerts and queue | FR-001 |
| 2 | Compare Sales Revenue / Transactions with Analytics for this month | Equal | FR-002, SC-001 |
| 3 | Compare Active Stringing / Ready for Pickup with Services' status chips | Equal; caption "N received · M in progress" | FR-004 |
| 4 | Pick Last month, then This year | Only the two sales cards change; URL keeps the period | US3 |
| 5 | Click each quick action | Create Sale, Create Stringing Order, Pre-orders, Customers with Add Customer open | US2 |
| 6 | Compare the chart with Analytics → Last 7 days | Same bars | FR-006 |
| 7 | Stock alerts vs Inventory low/out-of-stock | Same counts; out of stock listed first | FR-007 |
| 8 | Work queue | Ready → In Progress → Received, oldest first; order ID opens its details | FR-008 |
| 9 | Stop the backend and reload | Each section shows an error with Retry | FR-009 |
| 10 | Phone width | Cards and sections stack; no horizontal page scroll | — |
