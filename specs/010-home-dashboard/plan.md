# Implementation Plan: Home Dashboard

**Branch**: `010-home-dashboard` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

## Summary

This feature replaces the Home placeholder with the reference dashboard, built from endpoints
that already exist ([R1](research.md#r1-reuse-existing-endpoints-one-backend-addition)):

- the analytics report, twice: once for the period and once for the last 7 days;
- stringing status counts and the stringing order list;
- the inventory out-of-stock and low-stock lists.

The one backend change is a `queue` ordering for the stringing list. The frontend adds
`features/home/`, reuses the 009 period picker and bar chart, and lets Customers open Add
Customer from the URL.

## Technical Context

**Stack**: as in 005–009. No new dependencies. No migrations.

**Testing**: Django `TestCase`/`APITestCase`; Vitest + Testing Library + MSW + axe.

**Performance**: 6 parallel GETs, all on existing indexed endpoints. Home is lazy-loaded like
the other pages.

**Checkout-path impact**: none.

## Constitution Check

| Principle / rule | Status | How this plan complies |
|---|---|---|
| **I. Layering** | ✅ | The new ordering lives in `stringing.selectors`. The view is unchanged. |
| I. Explicit state | ✅ | The status rank uses `StringingOrder.Status` values. |
| **II. Testing** | ✅ | Selector and API tests for `queue`. Unit tests for the Home view-model helpers. Page integration tests for every section, the states, the period, links, independent failure, and axe. |
| **III. UX consistency** | ✅ | `KpiCard`, `Card`, `Button`, `DataTable`, `StatusBadge`, the 009 `BarChart`/`PeriodPicker`, and shared formatters. Loading, empty and error (Retry) states per section. |
| **IV. Performance** | ✅ | No new queries beyond existing paginated endpoints. Ordering uses existing indexes (`status`, `created_at`). |
| Security | ✅ | Read-only. All endpoints are already authenticated. Home shows no cost or profit; the profit field is not rendered even when present. |
| New dependencies | ✅ | None. |

**Gate result**: PASS.

## Project Structure

```text
backend/stringing/selectors.py          # ORDERINGS["queue"]
backend/stringing/tests/                 # queue ordering tests

frontend/src/
├── api/stringing.ts                     # ordering: 'queue'
├── features/home/
│   ├── HomePage.tsx                     # overview, actions, chart, alerts, queue
│   ├── StockAlerts.tsx  WorkQueue.tsx
│   ├── dashboard.ts                     # stockAlerts(), activeStringing(), lastSevenDays()
│   └── *.test.ts(x)
├── features/customers/CustomersPage.tsx # ?new=1 opens Add Customer
├── routes/workAreas.ts                  # Home loads features/home/HomePage; subtitle
├── pages/HomePage.tsx                   # removed (placeholder)
└── styles/components/_home.scss
```

## Complexity Tracking

None.
