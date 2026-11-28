# Data Model: Customer Screens

Changes relative to [feature 001's data model](../001-customer-management/data-model.md).

## CustomerAuditEvent (changed)

| Field | Type | Notes |
|---|---|---|
| `reason` | `CharField(500, blank=True)` | **New.** Required (non-blank, trimmed) by `remove_customer` for `ARCHIVED` and `DELETED` events created through Remove. `""` for `REACTIVATED` and for rows written before this feature. |

Migration `customers/0004_customerauditevent_reason`: one additive column with default `""`;
no backfill.

Rules (service-enforced, see [research R2](research.md#r2-removal-reason-on-the-audit-event-fr-017)):

- `reason.strip()` must be non-empty and ≤ 500 characters, else
  `ValidationError({"reason": [...]})`.
- Events remain append-only; nothing updates or deletes them.

## Customer (unchanged schema)

No new columns. Removal reuses `is_active` (archive) or deletes the row.

### Derived: list row

| Field | Source |
|---|---|
| `id`, `full_name`, `phone_number`, `email`, `is_active` | as before |
| `address` | `Customer.address` (newly exposed in the list) |
| `sales_count` | `Count("sales", filter=~Q(sales__status="DRAFT"))`, the same rule as `customer_summary().sales_count` |

## Remove outcome

```text
remove_customer(customer, user, reason)
  ├─ reason invalid ─────────────────────────────► 400 {"reason": [...]}
  ├─ no history AND user has delete_customer ────► DELETED  (audit event + row deleted)
  ├─ is_active ──────────────────────────────────► ARCHIVED (is_active=False + audit event)
  └─ already archived ───────────────────────────► 400 "This customer is already removed."
```

"History" is `has_history()` from 001: any sale (drafts included), stringing order or pre-order.

## Frontend types

```ts
interface CustomerRow extends CustomerListItem { address: string; sales_count: number }

type RemoveOutcome = 'DELETED' | 'ARCHIVED'
interface CustomerRemoveResult { outcome: RemoveOutcome; customer: Customer | null }

interface CustomerFormValues { full_name: string; phone_number: string; address: string }
```

`CustomerArchiveEvent` gains `reason: string` and its `action` union adds `'DELETED'` for
completeness (it is never returned for an existing customer).

## Status badge

`STATUS_BADGES.customer = { active: Active (navy), archived: Removed (muted) }`. Only the
`archived` badge is rendered in the table (active rows show no badge, matching the mockup).
