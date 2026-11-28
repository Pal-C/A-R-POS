---
description: "Task list for Customer Screens"
---

# Tasks: Customer Screens

**Input**: Design documents from `/specs/008-customer-ui/`

**Tests**: Required (constitution II). Write tests first and see them fail.

**Organization**:

- US1: find a customer (list, search, pagination)
- US2: add a customer
- US3: edit a customer
- US4: remove a customer
- US5: filter by status and restore

---

## Phase 1: Setup

- [X] T001 Create frontend/src/features/customers/ and add customer row fixtures (`makeCustomerRow`, a page of rows) to frontend/src/test/fixtures.ts.

---

## Phase 2: Foundational (blocks all stories)

- [X] T002 Extend frontend/src/api/customers.ts: `CustomerRow` (data-model.md "Frontend types"), `list()` returns `Paginated<CustomerRow>`, `CustomerArchiveEvent.reason` and `'DELETED'` in its action union, `RemoveOutcome`/`CustomerRemoveResult`, and `remove(id, { reason })` posting to `/customers/{id}/remove/` (contracts/customers-api.md). Rename the existing hard-delete client call so `remove` names the new action, and update any callers.
- [X] T003 [P] Add the `customer` domain to frontend/src/lib/statusBadges.ts (data-model.md "Status badge"), with a test in frontend/src/lib/statusBadges.test.ts.
- [X] T004 [P] Create frontend/src/features/customers/hooks.ts: `CUSTOMERS_PAGE_SIZE = 20`, `useCustomers(params)` (keepPreviousData), `invalidateCustomers(queryClient)` invalidating `customerKeys.all`.

---

## Phase 3: User Story 1 — Find a customer (P1) 🎯 MVP

**Goal**: the Customers page lists customers with Name, Sales, Address, Contact No., search, and pagination.

**Independent test**: quickstart scenarios 1–3.

### Tests

- [X] T005 [P] [US1] Selector tests in backend/customers/tests/test_selectors.py: `sales_count` excludes drafts, includes cancelled, equals `customer_summary().sales_count`, and is 0 with no sales; search and status filters still apply with the annotation (research R3).
- [X] T006 [P] [US1] API tests in backend/customers/tests/test_api.py: list items include `address` and `sales_count`; query count is 2 for a page of customers with sales; `phone-matches` response shape unchanged.
- [X] T007 [P] [US1] Page tests in frontend/src/features/customers/CustomersPage.test.tsx: columns and values, dash for empty address/contact, loading, error with Retry, empty (none yet / no matches with Clear search), search updates the URL and resets page, pagination footer text and page change, URL restore on mount, page overflow moves to last page (research R6), axe.

### Implementation

- [X] T008 [US1] Annotate `sales_count` in `search_customers()` in backend/customers/selectors.py (data-model.md "Derived: list row").
- [X] T009 [US1] Add `CustomerRowSerializer` (extends `CustomerListSerializer` with `address`, `sales_count`) in backend/customers/serializers.py and use it for the list GET in `CustomerListCreateView` in backend/customers/views.py.
- [X] T010 [US1] Build frontend/src/features/customers/CustomersPage.tsx: toolbar (SearchBox "Search by name, number", FilterMenu placeholder wired in US5, Add button), DataTable with Name/Sales/Address/Contact No. (truncation with title), row actions slot, Pagination (`noun="customers"`), URL state as in SalesPage, overflow redirect (research R6).
- [X] T011 [US1] In frontend/src/routes/workAreas.ts point `/customers` at `CustomersPage` and set the subtitle to "View customers and their details." (FR-001).

**Checkpoint**: Customers list works end to end.

---

## Phase 4: User Story 2 — Add a customer (P1)

**Goal**: "+ Add Customer" opens a dialog that creates a customer.

**Independent test**: quickstart scenarios 4–6.

### Tests

- [X] T012 [P] [US2] Unit tests in frontend/src/features/customers/customerForm.test.ts: `initialValues`, `validate` (blank/whitespace name → "Enter the customer name."; phone optional), `changedFields`, `toWriteBody` trimming, `duplicatePhoneNote` text with one and several matches.
- [X] T013 [P] [US2] Dialog tests in frontend/src/features/customers/CustomerFormDialog.test.tsx (add mode): labels/placeholders from the mockup, client validation blocks submit, server field errors inline, non-field error as alert, busy state blocks double submit, success toast (with duplicate warning) and list invalidation, Cancel/Escape close without saving, focus starts in Customer Name, axe.

### Implementation

- [X] T014 [US2] Create frontend/src/features/customers/customerForm.ts (data-model.md `CustomerFormValues`; research R7).
- [X] T015 [US2] Create frontend/src/features/customers/CustomerFormDialog.tsx using `Modal`, `TextField` (Contact # `type="tel"`, placeholder "09XX XXX XXXX"; Address placeholder "e.g. Cebu City") and a `<form>` so Enter submits (FR-009, FR-011, FR-013, FR-021).
- [X] T016 [US2] Wire the Add button in CustomersPage.tsx to open the dialog in add mode.

---

## Phase 5: User Story 3 — Edit a customer (P2)

**Goal**: the pencil icon opens the same dialog prefilled; Save changes sends only changed fields.

**Independent test**: quickstart scenario 7.

- [X] T017 [P] [US3] Edit-mode tests in frontend/src/features/customers/CustomerFormDialog.test.tsx: title "Edit Customer", button "Save changes", prefilled values, PATCH body contains only changed fields (never email/notes), no-change save closes without a request, blank name rejected.
- [X] T018 [US3] Support edit mode in CustomerFormDialog.tsx (`customer?: CustomerRow`) and add the pencil `IconButton` ("Edit {name}") to the row actions in CustomersPage.tsx (FR-010, FR-012).

---

## Phase 6: User Story 4 — Remove a customer (P2)

**Goal**: the X icon opens Remove Customer; the server deletes a history-less customer or archives one with history, recording the reason.

**Independent test**: quickstart scenarios 8–11, 13.

### Tests

- [X] T019 [P] [US4] Model/migration check in backend/customers/tests/test_models.py: `CustomerAuditEvent.reason` defaults to `""` (data-model.md `CustomerAuditEvent.reason`).
- [X] T020 [P] [US4] Service tests in backend/customers/tests/test_remove.py covering every case in contracts/customers-api.md "Required tests → Services", including that linked sales/orders are unchanged and nothing is written on a rejected reason.
- [X] T021 [P] [US4] API tests in backend/customers/tests/test_api.py for `POST /customers/{id}/remove/`: 401, 403 without `archive_customer`, 404, 400 blank/over-long reason, 200 `DELETED` and 200 `ARCHIVED` shapes, fixed query count; detail `last_archive_event.reason`.
- [X] T022 [P] [US4] Concurrency test in backend/customers/tests/test_concurrency.py: remove vs. concurrent sale attach (contracts "Concurrency").
- [X] T023 [P] [US4] Dialog tests in frontend/src/features/customers/RemoveCustomerDialog.test.tsx: names the customer, button disabled until non-blank reason and ticked box, sends trimmed reason, outcome-specific toasts (deleted vs. kept history), server error shown, list invalidated, axe; plus in CustomersPage.test.tsx the X icon is hidden without `customers.archive_customer`.

### Implementation

- [X] T024 [US4] Add `reason` to `CustomerAuditEvent` in backend/customers/models.py (data-model.md `CustomerAuditEvent.reason`) and generate backend/customers/migrations/0004_customerauditevent_reason.py.
- [X] T025 [US4] In backend/customers/services.py: `_record(..., reason="")`; optional `reason` on `archive_customer` and `delete_customer`; new `remove_customer(customer_id, user, reason)` returning `(outcome, customer_or_None)` with a `RemoveOutcome` TextChoices, following research R1 and data-model.md "Remove outcome"; docstring states side effects.
- [X] T026 [US4] In backend/customers/serializers.py add `RemoveCustomerSerializer` (`reason` CharField, trimmed) and `reason` on `ArchiveEventSerializer`; add `RemoveCustomerView` in backend/customers/views.py (archive permission check; the service itself checks `customers.delete_customer` per R1) and route `<int:pk>/remove/` in backend/customers/urls.py.
- [X] T027 [US4] Create frontend/src/features/customers/RemoveCustomerDialog.tsx (`TextAreaField` "Reason for removal", placeholder "Required: e.g. duplicate record"; `ConfirmCheck` "Are you sure? Customers with no sales or orders are deleted permanently; others are hidden and can be restored."; FR-014, FR-015) and add the X `IconButton` ("Remove {name}") gated by `hasPermission('customers.archive_customer')` in CustomersPage.tsx.

---

## Phase 7: User Story 5 — Filter by status and restore (P3)

**Goal**: Filter → Active / Removed / All; Removed badge; Restore for permitted users.

**Independent test**: quickstart scenario 12.

- [X] T028 [P] [US5] Tests in frontend/src/features/customers/CustomersPage.test.tsx (filter sets `?status=`, resets page, Removed badge, filter shows active state, combined with search) and frontend/src/features/customers/RestoreCustomerDialog.test.tsx (confirm calls reactivate, toast, invalidation, hidden without permission).
- [X] T029 [US5] Wire the status `FilterMenu` (research R4) and the Removed badge in CustomersPage.tsx; removed rows show Restore instead of Remove.
- [X] T030 [US5] Create frontend/src/features/customers/RestoreCustomerDialog.tsx calling `customersApi.reactivate`.

---

## Phase 8: Polish & Cross-Cutting

- [X] T031 [P] Update frontend/README.md (Customers screen) and confirm the sidebar customer count still refreshes after add/remove.
- [X] T032 Run the automated checks in specs/008-customer-ui/quickstart.md (backend tests, ruff, makemigrations --check; frontend lint, typecheck, test, build) and fix any failures.
- [ ] T033 Walk through the manual scenarios in specs/008-customer-ui/quickstart.md in the running app.

---

## Dependencies

- Phase 1 → Phase 2 → stories.
- US1 (T008–T011) is required by every other story (the page hosts the dialogs).
- US2 → US3 (edit extends the same dialog).
- US4 backend (T024–T026) is independent of US2/US3; its frontend (T027) needs US1.
- US5 needs US1; Restore uses the existing reactivate endpoint.

## Parallel examples

- After Phase 2: T005, T006, T007 together; then T019–T023 alongside US2 work.
- Backend US4 (T024–T026) can run in parallel with frontend US2/US3 (T012–T018).

## Implementation strategy

1. MVP: Phases 1–3 (read-only list with real data).
2. Add US2 and US3 (create/edit) — the page is now useful day to day.
3. Add US4 (remove with reason), then US5 (filter + restore).
4. Polish and run the quickstart.
