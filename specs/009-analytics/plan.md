# Implementation Plan: Reports & Analytics Screen

**Branch**: `009-analytics` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-analytics/spec.md`

## Summary

This feature adds the Analytics page from the reference and one read-only report endpoint.

**Backend**: a new `reports` app ([R1](research.md#r1-where-the-report-lives-a-new-read-only-reports-app)).
Its selector `analytics_report` combines:

- completed sales;
- stringing orders paid in full, minus refunds made after pickup.

Both come from query helpers in `sales` and `stringing`, and the existing stringing revenue
report now uses the same helpers ([R2](research.md#r2-one-recognition-rule-per-domain-shared-with-existing-reports)).
Buckets are aggregated in the database in the store's time zone with a fixed 5 queries
([R3](research.md#r3-bucketing-by-day-month-or-year-in-the-stores-time-zone)).

**Frontend**: a new `src/features/analytics/` folder with:

- the page;
- a period picker;
- a dependency-free bar chart ([R7](research.md#r7-chart-without-a-chart-library));
- best sellers, stringing performance and revenue-mix panels;
- a client-side CSV export ([R6](research.md#r6-export-as-csv-built-in-the-browser)).

## Technical Context

**Language/Version**: as in 005–008: TypeScript ~6.0 strict, React 19.3, Python 3.15,
Django 6.1, DRF 3.18.

**Primary Dependencies**: no new runtime or development dependencies.

**Storage**: PostgreSQL. No migrations.

**Testing**: Django `TestCase`/`APITestCase` with `assertNumQueries`; Vitest + Testing Library
+ MSW + axe.

**Performance Goals**:

- The report takes ≤ 1 s for a year of data (SC-002), in 5 queries on the indexed `sale_date`
  and `paid_in_full_at`.
- No locks are taken.

**Checkout-path impact (Principle IV)**: none ([R9](research.md#r9-checkout-path-impact)).

**Constraints**:

- Read-only.
- Money is `Decimal` on the server and strings plus BigInt cents on the client. Floats are
  used only for bar heights.
- Store-local dates.

**Scale/Scope**:

- 1 endpoint, 1 new app with no models, and 3 query helpers factored out.
- 1 page, 6 components, 2 pure modules (`period.ts`, `analyticsCsv.ts`) and 1 hook.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How this plan complies |
|---|---|---|
| **I. Layering** | ✅ | Aggregation lives in `reports/selectors.py`. Recognition rules stay in each owning app's selectors (R2). The view only validates the query and serializes the result. No writes. |
| I. Explicit state | ✅ | `Grouping` is a `TextChoices` on the backend and a union type on the frontend. |
| I. Size | ✅ | The selector is split into per-source helpers, each under 60 lines. |
| **II. Testing** | ✅ | See the [contract tests](contracts/analytics-api.md#required-tests) and the SC-004 equality test. Frontend: unit tests for `period.ts` and `analyticsCsv.ts`; page integration tests (states, period, grouping, URL, export); axe. |
| **III. UX consistency** | ✅ | Built from `KpiCard`, `Card`, `Button` and the shared money/date formatters. Loading, empty, error (Retry) and success states. The chart has a text alternative, and the highest bar is not marked by colour alone. |
| **IV. Performance** | ✅ | A fixed query count, asserted in a test. The 5-year cap bounds the work. There's no unbounded list: buckets are at most 92 and products at most 5. No chart library, so the bundle stays within budget. |
| Append-only / money / migrations | ✅ | Read-only, Decimal money, no migrations. |
| **Security: cost visibility gated by permission** | ✅ | Gross profit and stringing direct costs are left out of the response unless the user has `catalog.view_product_cost` (superusers have every permission). The page and export omit them ([R5](research.md#r5-access)). |
| Security: CSV | ✅ | Formula-injection guard on exported cells (R6). |
| **New dependencies** | ✅ | None. |

**Gate result**: PASS before research and again after design.

## Project Structure

### Documentation (this feature)

```text
specs/009-analytics/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/analytics-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── config/settings.py, urls.py   # register reports; /api/reports/
├── reports/                      # new app, no models
│   ├── apps.py  selectors.py  serializers.py  views.py  urls.py
│   └── tests/ test_selectors.py  test_api.py  factories (reuse sales/stringing factories)
├── sales/selectors.py            # completed_sales()
└── stringing/selectors.py        # recognized_orders(), after_pickup_refunds(); revenue_report uses them

frontend/src/
├── api/reports.ts                # AnalyticsReport types + reportsApi.analytics()
├── features/analytics/
│   ├── AnalyticsPage.tsx         # toolbar, cards, panels, states
│   ├── PeriodPicker.tsx          # date range popover + presets
│   ├── BarChart.tsx              # bars + sr-only table
│   ├── BestSellers.tsx  StringingPerformance.tsx  RevenueMix.tsx
│   ├── period.ts  analyticsCsv.ts  hooks.ts
│   └── *.test.ts(x)
├── routes/workAreas.ts           # Analytics item under Pre-Orders
└── styles/                       # analytics styles using existing tokens
```

**Structure Decision**: the same web-app layout as 005–008, plus one read-only backend app
for cross-domain reporting.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| New Django app outside the constitution's list of domain apps | The report reads two domains, and neither should own it | Putting it in `sales` or `stringing` would create a dependency between those domains. |
