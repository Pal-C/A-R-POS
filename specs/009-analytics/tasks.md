---
description: "Task list for Reports & Analytics Screen"
---

# Tasks: Reports & Analytics Screen

**Input**: Design documents from `/specs/009-analytics/`

**Tests**: Required (constitution II). Write tests first and see them fail.

**Organization**:

- US1: headline figures
- US2: period and grouping
- US3: chart and best sellers
- US4: stringing performance and revenue mix
- US5: CSV export

---

## Phase 1: Setup

- [X] T001 Create backend/reports/ (apps.py, `__init__.py`, tests/`__init__.py`, empty urls.py); register `reports` in backend/config/settings.py and route `api/reports/` in backend/config/urls.py.
- [X] T002 [P] Create frontend/src/features/analytics/ and add an `makeAnalyticsReport()` fixture to frontend/src/test/fixtures.ts.

---

## Phase 2: Foundational (blocks all stories)

- [X] T003 Refactor backend/stringing/selectors.py: extract `recognized_orders(start, end)` and `after_pickup_refunds(start, end)` and make `revenue_report` use them (research R2); the existing stringing tests must still pass.
- [X] T004 [P] Add `completed_sales(date_from, date_to)` to backend/sales/selectors.py with tests in backend/sales/tests/ (status and `sale_date` boundaries; data-model.md Sources).
- [X] T005 [P] Add frontend/src/api/reports.ts: types from data-model.md "Frontend types" and `reportsApi.analytics({date_from, date_to, grouping})`.

---

## Phase 3: User Story 1 — Headline figures (P1) 🎯 MVP

**Goal**: the Analytics page shows the four summary cards for this month.

**Independent test**: quickstart scenarios 1–3.

### Tests

- [X] T006 [P] [US1] Selector tests in backend/reports/tests/test_selectors.py:
  - summary inclusion and exclusion (statuses, backdated, boundaries);
  - profit from cost snapshots and the after-discount total;
  - stringing recognition in Manila time, refunds after pickup;
  - `service_revenue` equals `revenue_report().net_revenue_after_refunds` (SC-004);
  - empty period.
- [X] T007 [P] [US1] API tests in backend/reports/tests/test_api.py:
  - 401;
  - 200 for a plain user;
  - 400 for each validation rule in contracts/analytics-api.md;
  - response shape;
  - constant query count.
- [X] T008 [P] [US1] Page tests in frontend/src/features/analytics/AnalyticsPage.test.tsx:
  - sidebar item and header;
  - default period request;
  - card values and captions;
  - loading, error with Retry, and empty states;
  - axe.

### Implementation

- [X] T009 [US1] Implement `analytics_report()` summary and stringing/mix parts in backend/reports/selectors.py (data-model.md `AnalyticsReport`; research R3/R4), with `Grouping` TextChoices.
- [X] T010 [US1] Add `AnalyticsQuerySerializer` (data-model.md `AnalyticsQuery`) and `AnalyticsReportSerializer` in backend/reports/serializers.py, `AnalyticsReportView` in backend/reports/views.py, and route `analytics/` in backend/reports/urls.py.
- [X] T011 [US1] Create frontend/src/features/analytics/hooks.ts (`useAnalytics(period)` with keepPreviousData) and AnalyticsPage.tsx with the toolbar shell and four `KpiCard`s (Sales Revenue highlighted); register `/analytics` in frontend/src/routes/workAreas.ts under Pre-Orders (FR-001).

**Checkpoint**: cards show real data for this month.

---

## Phase 4: User Story 2 — Period and grouping (P1)

**Goal**: choose a range and Daily/Monthly/Yearly; the state is kept in the URL.

**Independent test**: quickstart scenarios 4–7.

- [X] T012 [P] [US2] Unit tests in frontend/src/features/analytics/period.test.ts:
  - defaults;
  - URL parse and serialize (defaults left out);
  - presets for a fixed "today", including the year boundary for Last month in January;
  - `validatePeriod` messages and limits;
  - `formatPeriodLabel`.
- [X] T013 [P] [US2] Tests in AnalyticsPage.test.tsx (the picker is tested through the page):
  - picking a range updates the URL and the request;
  - presets;
  - end before start blocked inline;
  - Daily over 92 days shows a message and sends no request;
  - chips switch grouping;
  - reload restores state;
  - Escape closes the picker and focus returns.
- [X] T014 [US2] Implement frontend/src/features/analytics/period.ts (data-model.md "Frontend period state"; research R8).
- [X] T015 [US2] Implement frontend/src/features/analytics/PeriodPicker.tsx and the grouping chips in AnalyticsPage.tsx.

---

## Phase 5: User Story 3 — Chart and best sellers (P2)

**Goal**: Sales by Day/Month/Year bars and the top 5 products.

**Independent test**: quickstart scenarios 4 and 6.

- [X] T016 [P] [US3] Selector tests in backend/reports/tests/test_selectors.py:
  - day, month and year buckets with gaps;
  - partial first and last month;
  - bucket sum equals `sales_revenue`;
  - top 5 ordering and tie-breaks;
  - cancelled lines excluded.
- [X] T017 [P] [US3] Component tests in frontend/src/features/analytics/BarChart.test.tsx and panels.test.tsx:
  - bar labels;
  - highest marked with text (tie goes to the latest);
  - zero data;
  - sr-only table;
  - ranking rows ("N sold", revenue);
  - empty message.
- [X] T018 [US3] Implement buckets and top products in backend/reports/selectors.py (research R3/R4).
- [X] T019 [US3] Implement frontend/src/features/analytics/BarChart.tsx (research R7) and BestSellers.tsx; wire both into AnalyticsPage.tsx with the chart title by grouping (FR-012, FR-013); add styles in frontend/src/styles/components/.

---

## Phase 6: User Story 4 — Stringing performance and revenue mix (P2)

**Goal**: the Stringing Performance panel and the Revenue Mix bar.

**Independent test**: quickstart scenario 2 (stringing parts) and the mix proportions.

- [X] T020 [P] [US4] Component tests in frontend/src/features/analytics/panels.test.tsx (values, captions, split widths, zero/zero shows an empty bar).
- [X] T021 [US4] Implement StringingPerformance.tsx and RevenueMix.tsx and wire them into AnalyticsPage.tsx (FR-014, FR-015).

---

## Phase 7: User Story 5 — Export CSV (P3)

**Goal**: EXPORT REPORT downloads the period's report as CSV.

**Independent test**: quickstart scenario 9.

- [X] T022 [P] [US5] Unit tests in frontend/src/features/analytics/analyticsCsv.test.ts:
  - sections and values;
  - quoting of commas and quotes;
  - formula-injection prefix;
  - BOM;
  - file name.

  Page test: Export calls the download helper with the current report; the button is disabled
  while loading.
- [X] T023 [US5] Implement frontend/src/features/analytics/analyticsCsv.ts (research R6) and the Export button in AnalyticsPage.tsx (FR-020).

---

## Phase 8: Polish & Cross-Cutting

- [X] T024 [P] Update frontend/README.md (Analytics screen) and remove the "Analytics omitted" note in workAreas.ts.
- [X] T025 Run the automated checks in specs/009-analytics/quickstart.md and fix any failures.
- [ ] T026 Walk through the manual scenarios in specs/009-analytics/quickstart.md in the running app.

---

## Dependencies

- Phase 1 → Phase 2 → stories.
- US1 hosts the page that every other story extends.
- US3 and US4 both extend `analytics_report` and AnalyticsPage, so they run in sequence (shared files).
- US5 needs the report type (T005) and the page.

## Parallel examples

- Phase 2: T004 and T005 alongside T003.
- US1: T006, T007 and T008 together.
- Frontend component tests (T017, T020, T022) can be written in parallel with backend T018.

## Implementation strategy

1. MVP: Phases 1–3 (cards with real data).
2. US2 (period), then US3 and US4 (panels), then US5 (export).
3. Polish and the quickstart.
