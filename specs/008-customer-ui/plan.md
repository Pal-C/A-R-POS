# Implementation Plan: Customer Screens

**Branch**: `008-customer-ui` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-customer-ui/spec.md`

## Summary

This feature replaces the Customers placeholder with the customer list, the Add/Edit Customer
dialog, the Remove Customer dialog and a Restore confirmation. It is built on the 005 design
system and the 006/007 page patterns.

**Backend additions**, all in `customers`:

- **A `remove` action** that permanently deletes a customer with no history and archives one
  with history, deciding under a row lock
  ([R1](research.md#r1-one-remove-action-that-deletes-or-archives-fr-016)).
- **A `reason` on the audit event**, required for removals
  ([R2](research.md#r2-removal-reason-on-the-audit-event-fr-017)).
- **`address` and `sales_count` in the list**, from one annotated query
  ([R3](research.md#r3-sales-count-and-address-in-the-list-fr-002-fr-003-fr-019)).

**Frontend**: a new `src/features/customers/` folder with the page, the form dialog (Add and
Edit), the remove and restore dialogs, a pure form model and hooks
([R5](research.md#r5-frontend-structure-and-reuse)). "Archived" is shown as **Removed**
([R4](research.md#r4-status-filter-wording)).

## Technical Context

**Language/Version**: as in 005–007: TypeScript ~6.0 strict, React 19.3, Python 3.15,
Django 6.1, DRF 3.18.

**Primary Dependencies**: no new runtime or development dependencies.

**Storage**: PostgreSQL. One additive `customers` migration (`CustomerAuditEvent.reason`).

**Testing**: Django `TestCase`, `APITestCase`, `TransactionTestCase` (remove vs. concurrent
attach) with query-count assertions. Vitest + Testing Library + MSW + axe.

**Target Platform / Project Type**: web application (Django API + React SPA).

**Performance Goals**:

- List ≤ 300 ms at p95; query count stays 2 per page.
- Remove: one round trip, a fixed number of queries.

**Checkout-path impact (Principle IV)**: none to finalization. `CustomerPicker` uses the same
list endpoint, which gains one aggregate in the same query
([R8](research.md#r8-checkout-path-impact)).

**Constraints**:

- Audit events are append-only; linked sales/orders are never modified.
- No browser `confirm` dialogs; destructive action needs reason + confirmation tick.
- Remove/Restore are hidden without `customers.archive_customer`.

**Scale/Scope**:

- 1 page, 3 dialogs, 1 pure module, 1 hooks module.
- 1 new endpoint, 2 changed responses, 1 migration.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Status | How this plan complies |
|---|---|---|
| **I. Layering** | ✅ | The delete-or-archive decision and reason validation live in `customers/services.py` (`remove_customer`), reusing `archive_customer`/`delete_customer`. The count is a selector annotation. The view only checks the permission, parses `reason` and serializes the outcome. |
| I. Transactions and locks | ✅ | `remove_customer` runs in one `transaction.atomic` and locks the customer row before the history check, as `delete_customer` already does. |
| I. Explicit state | ✅ | Outcomes are a `TextChoices` (`DELETED`/`ARCHIVED`) on the backend and a union type on the frontend. No new customer states. |
| **II. Testing** | ✅ | See the [contract tests](contracts/customers-api.md#required-tests). Frontend: unit tests for `customerForm.ts`; integration tests for the list (states, search, filter, pagination, permissions), Add/Edit, Remove (both outcomes, disabled button) and Restore; axe checks on each dialog. |
| **III. UX consistency** | ✅ | Shared `DataTable`, `Modal`, fields, `ConfirmCheck`, `FilterMenu`, `Pagination`, `StatusBadge` and toasts only. Loading, empty, error and success states for the list. Remove requires a reason and a confirmation tick and names what happens. Field errors inline. |
| **IV. Performance** | ✅ | One annotated aggregate keeps the list at 2 queries, asserted in a test. Remove is a fixed query count. Paginated at the project's 20. |
| **Append-only / money / constraints / migrations** | ✅ | Audit events stay append-only. No money changes. One additive migration with a safe default. |
| **Security** | ✅ | Remove requires `customers.archive_customer`; deletion additionally requires `customers.delete_customer`, checked on the server. The UI hides actions as a convenience only. Customer data stays behind authentication. |
| **New dependencies** | ✅ | None. |

**Gate result**: PASS before research, and PASS again after design.

**Follow-ups** (outside this scope):

- A customer detail page with sales/stringing/pre-order history (the endpoints exist).
- Showing the removal reason and who removed a customer under the Removed filter.

## Project Structure

### Documentation (this feature)

```text
specs/008-customer-ui/
├── plan.md  research.md  data-model.md  quickstart.md
├── contracts/customers-api.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
backend/customers/
├── models.py              # CustomerAuditEvent.reason
├── migrations/0004        # reason column
├── services.py            # remove_customer; reason arg on archive/delete; _record(reason)
├── selectors.py           # search_customers annotates sales_count
├── serializers.py         # CustomerRowSerializer, RemoveCustomerSerializer, event reason
├── views.py / urls.py     # list uses CustomerRowSerializer; RemoveCustomerView
└── tests/                 # test_remove.py + updates to selectors/api/concurrency tests

frontend/src/
├── api/customers.ts                  # CustomerRow, remove(), event reason
├── lib/statusBadges.ts               # customer domain
├── features/customers/
│   ├── CustomersPage.tsx             # toolbar, table, pagination, dialog host
│   ├── CustomerFormDialog.tsx        # Add + Edit
│   ├── RemoveCustomerDialog.tsx
│   ├── RestoreCustomerDialog.tsx
│   ├── customerForm.ts  hooks.ts
│   └── *.test.ts(x)
├── routes/workAreas.ts               # /customers → CustomersPage; subtitle
└── test/fixtures.ts                  # customer row fixtures
```

**Structure Decision**: the same web-app layout as 005–007. Backend changes stay in
`customers`; it reads `sales`, `stringing` and `preorders` relations only through existing
selectors and `has_history`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Removal reason is required by the service, not a DB constraint | Historic `ARCHIVED`/`DELETED` events and all `REACTIVATED` events have no reason | A conditional constraint would need fake backfilled reasons for old rows, which pollutes the audit log. |
