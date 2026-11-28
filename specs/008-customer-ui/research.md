# Research: Customer Screens

Decisions for [spec.md](spec.md). Each entry: Decision, Rationale, Alternatives considered.

## R1. One "remove" action that deletes or archives (FR-016)

**Decision**: add a service `customers.services.remove_customer(customer_id, user, reason)` and
an endpoint `POST /api/customers/{id}/remove/`. In one `transaction.atomic`, the service:

1. locks the customer row (`select_for_update`), as `delete_customer` already does;
2. validates the reason (trimmed, non-blank, ≤ 500 characters);
3. if the customer has no history (`has_history()` is false) **and** the user has
   `customers.delete_customer`: writes a `DELETED` audit event with the reason and deletes the
   row → outcome `DELETED`;
4. otherwise, if the customer is active: sets `is_active = False` and writes an `ARCHIVED`
   event with the reason → outcome `ARCHIVED`;
5. otherwise (already archived and can't be deleted): raises
   `ValidationError("This customer is already removed.")`.

The existing `archive_customer` and `delete_customer` services gain an optional
`reason=""` argument so `remove_customer` reuses them inside its transaction (both are
`@transaction.atomic`, which nests as a savepoint; the lock is taken once in `remove_customer`
and re-taken harmlessly by the inner call).

**Rationale**:

- The UI doesn't know whether a customer has stringing orders or pre-orders (the list only
  shows the sales count), so the server must decide. Deciding under the row lock avoids a race
  where an order is attached between a client-side check and the delete (feature 001 research
  R6).
- One round trip, one confirmation dialog, one outcome in the response.
- Permission fallback (archive when the user may not delete) follows the clarification and
  US4-7: a user with only the archive permission can still clear the record from lists.

**Alternatives considered**:

- *Client calls DELETE, then falls back to archive on 400*: two requests, a race window, and the
  reason would have to be sent twice.
- *Always archive*: rejected by the clarification (history-less records should be deleted).

## R2. Removal reason on the audit event (FR-017)

**Decision**: add `reason = models.CharField(max_length=500, blank=True)` to
`CustomerAuditEvent` (migration `0004_customeraudit_reason`). The service requires a non-blank
reason for removals; `REACTIVATED` events and historic rows keep `""`. Expose `reason` in
`ArchiveEventSerializer` so the detail payload's `last_archive_event` carries it.

**Rationale**: the audit event already records who, when, the customer id and name, and it
survives deletion (`customer_ref` is not a foreign key). Adding the reason there keeps one
append-only removal log.

**Alternatives considered**:

- *A reason column on `Customer`*: lost on deletion and overwritten on repeat archives.
- *A DB constraint requiring a reason for ARCHIVED/DELETED*: historic rows have none, so it
  would need a backfill with fake text. The service enforces it instead; documented in the
  plan's Complexity Tracking.

## R3. Sales count and address in the list (FR-002, FR-003, FR-019)

**Decision**: `search_customers()` annotates
`sales_count=Count("sales", filter=~Q(sales__status=Sale.Status.DRAFT))`. A new
`CustomerRowSerializer` (extends `CustomerListSerializer` with `address` and `sales_count`) is
used by the list GET only. `phone_matches` and other uses of `CustomerListSerializer` are
unchanged.

**Rationale**:

- One aggregate in the page query, so the list stays at 2 queries (count + page) regardless of
  page size.
- The filter matches `customer_summary()`'s `FINALIZED_SALE` (non-draft, cancelled included),
  so the list and the summary agree (SC-006). A test pins that.
- `Count` with a join and `GROUP BY` on the customer PK is fine at shop scale; the
  `sales.customer_id` foreign key is already indexed.

**Alternatives considered**:

- *Subquery count*: same result, more code; reserve it if the join ever shows up in timings.
- *Add the fields to `CustomerListSerializer`*: `phone_matches` would then need the annotation
  too, and the picker doesn't need them.

## R4. Status filter wording

**Decision**: the UI labels `status=archived` as **Removed** (filter option and badge) and
`status=active` as **Active**. The URL keeps the API value (`?status=archived`). Default (no
param) is Active; "All" is `?status=all`.

**Rationale**: the mockup's verb is "Remove"; staff never see the word "archive". The API and
the admin keep the 001 terms, so nothing else changes.

**Alternatives considered**: renaming the API values — breaks feature 001's contract and tests.

## R5. Frontend structure and reuse

**Decision**: a new `src/features/customers/` folder:

- `CustomersPage.tsx`: toolbar (SearchBox, FilterMenu, Add button), `DataTable` with row
  actions, `Pagination`; dialog state lives here; search/filter/page in the URL (same `update`
  helper pattern as `SalesPage`).
- `CustomerFormDialog.tsx`: one component for Add and Edit (`customer?: CustomerRow`).
- `RemoveCustomerDialog.tsx`: reason (`TextAreaField`), `ConfirmCheck`, outcome-specific toast.
- `RestoreCustomerDialog.tsx`: short confirmation dialog calling the existing `reactivate`.
- `customerForm.ts`: pure helpers: `initialValues(customer?)`, `validate(values)`,
  `changedFields(customer, values)` (edit sends only changed fields), `duplicatePhoneNote()`.
- `hooks.ts`: `useCustomers(params)`, `invalidateCustomers(queryClient)`, `CUSTOMERS_PAGE_SIZE`.

Shared pieces reused as-is: `Modal`, `Button`, `IconButton`, `TextField`, `TextAreaField`,
`ConfirmCheck`, `DataTable`, `FilterMenu`, `SearchBox` (250 ms debounce), `Pagination`,
`StatusBadge` (new `customer` domain: `active` → Active, `archived` → Removed), `useToast`,
`useAuth().hasPermission`, `toApiError`.

**Rationale**: matches the 006/007 layout; no new shared components are needed.

## R6. Page overflow after removal (edge case)

**Decision**: after a successful removal, invalidate the list; when the refetched page is empty
and `page > 1`, `CustomersPage` replaces `page` with the last page
(`Math.max(1, Math.ceil(count / pageSize))`). The same rule fixes a stale `?page=` in a
bookmarked URL.

**Rationale**: simple, local, and covers both the removal and the bookmark case.

## R7. Contact number

**Decision**: Contact # is optional (clarification). The dialog uses `type="tel"`,
`inputMode="tel"`, placeholder "09XX XXX XXXX"; the server's character rule
(digits, spaces, `+ - ( )`) is the only validation, shown inline. Duplicate-number warnings use
`duplicate_phone_customers` from the create/update response (already returned by 001).

## R8. Checkout-path impact

None. The customer list endpoint gains one annotated aggregate. `CustomerPicker` (used during
checkout) calls the same endpoint; its query count stays 2 and the payload gains two small
fields. No change to sale finalization.
