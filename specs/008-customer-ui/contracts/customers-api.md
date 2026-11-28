# API Contract Changes: Customers (008)

This document lists only the changes to
[001's customers contract](../../001-customer-management/contracts/customers-api.md). The
conventions are the same: field errors are `400 {"field": [...]}`, non-field errors are
`400 {"detail"|"non_field_errors": ...}`, and every endpoint requires authentication.

| Method | Path | Change | Permission |
|---|---|---|---|
| GET | `/api/customers/` | Each item adds `address` and `sales_count` | authenticated |
| GET | `/api/customers/{id}/` | `last_archive_event.reason` added | authenticated |
| **POST** | **`/api/customers/{id}/remove/`** | **New** | `customers.archive_customer` (+ `customers.delete_customer` to permanently delete) |

Unchanged and used by the UI: `POST /api/customers/` (create), `PATCH /api/customers/{id}/`
(edit), `POST /api/customers/{id}/reactivate/` (Restore).

## GET /api/customers/ — list item

```json
{
  "id": 12,
  "full_name": "Natasha Hams",
  "phone_number": "09982572933",
  "email": "",
  "is_active": true,
  "address": "Cebu City",
  "sales_count": 5
}
```

`sales_count` counts the customer's non-draft sales (cancelled included), equal to
`summary.sales_count` on the detail endpoint. Query count: 2 (count + page) for any page size.

## POST /api/customers/{id}/remove/

Request:

```json
{ "reason": "Duplicate record of Natasha Hams" }
```

Responses:

| Status | Body | When |
|---|---|---|
| 200 | `{"outcome": "ARCHIVED", "customer": { ...detail... }}` | The customer has history, or the user lacks `delete_customer` |
| 200 | `{"outcome": "DELETED", "customer": null}` | No history and the user has `delete_customer` |
| 400 | `{"reason": ["Enter a reason for removing this customer."]}` | Blank reason |
| 400 | `{"reason": ["Ensure this field has no more than 500 characters."]}` | Too long |
| 400 | `["This customer is already removed."]` | Already archived and not deletable |
| 401 / 403 / 404 | standard | Unauthenticated / no `archive_customer` / unknown id |

Side effects: one `CustomerAuditEvent` (`ARCHIVED` or `DELETED`) with `reason`,
`performed_by` and `created_at`; then the archive or the delete. Linked sales, stringing orders,
pre-orders and payments are never modified.

## Required tests

- **Models / migration**: `reason` defaults to `""`; existing events keep working.
- **Services** (`remove_customer`):
  - no history + delete permission → row deleted, `DELETED` event with the reason;
  - no history, archive-only user → archived;
  - with a sale / a stringing order / a pre-order → archived, records still linked;
  - draft-only sale counts as history (archived, not deleted);
  - blank and over-long reasons rejected with nothing written;
  - already archived + history → rejected;
  - already archived + no history + delete permission → deleted.
- **Selectors**: `sales_count` excludes drafts, includes cancelled, and equals
  `customer_summary().sales_count`; search and status filters still apply.
- **API**:
  - list: new fields in the shape; query count is 2 with several customers that have sales;
  - remove: 401, 403 (no archive permission), 404, 400 (reason), 200 for both outcomes;
  - detail: `last_archive_event.reason` present.
- **Concurrency**: a sale attached to the customer while `remove_customer` holds the lock ends
  with either the sale saved and the customer archived, or the delete committed and the sale
  rejected (extends 001's `test_concurrency.py`).
