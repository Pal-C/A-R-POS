---
description: "Task list for Home Dashboard"
---

# Tasks: Home Dashboard

**Tests**: Required (constitution II). Write tests first.

## Phase 1: Foundational

- [X] T001 [P] Add `queue` to `ORDERINGS` in backend/stringing/selectors.py (data-model.md "Stringing list ordering"), with selector and API tests in backend/stringing/tests/test_selectors.py and backend/stringing/tests/test_api.py (contracts/stringing-api.md).
- [X] T002 [P] Allow `ordering: 'queue'` in frontend/src/api/stringing.ts.
- [X] T003 [P] Create frontend/src/features/home/dashboard.ts (`stockAlerts`, `activeStringing`, `lastSevenDays`; data-model.md "Frontend view models"), with tests in dashboard.test.ts.

## Phase 2: US1 + US3 — Overview cards and period (P1/P2)

- [X] T004 [US1] Page tests in frontend/src/features/home/HomePage.test.tsx:
  - header and subtitle;
  - the default period request (with a fitting grouping);
  - card values and captions;
  - the period change affects only the sales cards;
  - one failing section doesn't hide the others;
  - axe.
- [X] T005 [US1] Build frontend/src/features/home/HomePage.tsx with the Store overview header, `PeriodPicker` (URL `from`/`to`) and four `KpiCard`s (FR-001–004). Point Home in frontend/src/routes/workAreas.ts at it with the new subtitle, and remove frontend/src/pages/HomePage.tsx.

## Phase 3: US2 — Quick actions (P1)

- [X] T006 [US2] Tests: each button's destination. In CustomersPage.test.tsx, `?new=1` opens Add Customer and the parameter is dropped.
- [X] T007 [US2] Add the quick actions to HomePage.tsx (FR-005) and `?new=1` handling to frontend/src/features/customers/CustomersPage.tsx (research R4).

## Phase 4: US4–US6 — Chart, stock alerts, work queue (P2)

- [X] T008 [US4] Tests: the 7-day request, the chart, the empty message, the View analytics link.
- [X] T009 [US5] Tests: chips, ordering, badges, at most 5 rows, the empty message, the View inventory link.
- [X] T010 [US6] Tests: the request params, columns, Walk-in, the order link, View all N, the empty message.
- [X] T011 [US4] Add the Sales by day card (reusing `BarChart`; FR-006) to HomePage.tsx.
- [X] T012 [US5] Create frontend/src/features/home/StockAlerts.tsx (FR-007).
- [X] T013 [US6] Create frontend/src/features/home/WorkQueue.tsx using `DataTable` and `StatusBadge` (FR-008).
- [X] T014 Add frontend/src/styles/components/_home.scss (layout, alert chips and badges) using tokens only.

## Phase 5: Polish

- [X] T015 [P] Update frontend/README.md (Home).
- [X] T016 Run the automated checks in quickstart.md.
- [X] T017 Manual walkthrough of quickstart.md.
