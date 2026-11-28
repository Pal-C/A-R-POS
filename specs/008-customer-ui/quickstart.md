# Quickstart: Customer Screens

## Prerequisites

- The setup from feature 005's quickstart.
- Run `manage.py migrate`. This applies customers migration 0004.
- Three staff accounts:
  - **manager**: `customers.archive_customer` and `customers.delete_customer`;
  - **supervisor**: `customers.archive_customer` only;
  - **cashier**: no extra permissions.
- At least 25 active customers, including "Natasha Hams" (09982572933, Cebu City) with 5
  completed sales and 1 draft sale, and "Test Walkin" with no history.

## Automated checks (all must pass)

```bash
cd backend && .venv/bin/python manage.py test && .venv/bin/ruff check . && .venv/bin/python manage.py makemigrations --check --dry-run
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

## Manual validation scenarios

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Open Customers | Name, Sales, Address, Contact No. columns; first 20 by name; "Showing 1–20 of N customers"; Natasha's Sales shows 5 (draft not counted) | US1-1, US1-2 |
| 2 | Search "nat", then "2572933", then "zzz" | Natasha only; Natasha only; empty state with Clear search | US1-3..5 |
| 3 | Go to page 2, reload, press Back | Same page/search restored | FR-008 |
| 4 | Add Customer: name "Mia Quezon", 09972683711, Brgy. Lahug → Create | Toast names Mia; she appears in the list | US2-1 |
| 5 | Add Customer with blank name; with phone "abc" | Inline errors; nothing saved | US2-2, US2-3 |
| 6 | Add another customer with 09972683711 | Created; toast warns the number is shared with Mia Quezon | US2-4 |
| 7 | Edit Mia: change address → Save changes | Row shows new address; email/notes unchanged (check admin) | US3 |
| 8 | As manager, remove "Test Walkin" with reason "test record" | Toast says permanently deleted; gone under All | US4-4 |
| 9 | As manager, remove Natasha with a reason | REMOVE disabled until reason + checkbox; toast says history kept; Natasha's sales still show her; she appears under Filter → Removed with a Removed badge | US4-2, US4-3, US4-5, US5-1 |
| 10 | As supervisor, remove a customer with no history | Archived, not deleted | US4-7 |
| 11 | As cashier, open Customers | No remove (X) or Restore actions; POST to `/remove/` returns 403 | US4-6 |
| 12 | As manager, Filter → Removed → Restore Natasha | She returns to the Active list | US5-2 |
| 13 | On the last page with one row, remove that customer | The list moves to the previous page | Edge cases |
| 14 | Tab through Add Customer; Enter submits; Escape closes; focus returns to the button | Keyboard-only flow works | FR-021, SC-002 |
