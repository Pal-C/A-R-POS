# API Contract Changes: Stringing (010)

Only one change from [007's contract](../../007-stringing-ui/contracts/):

| Method | Path | Change |
|---|---|---|
| GET | `/api/stringing/orders/` | `ordering` accepts `queue` |

`ordering=queue` orders by status (READY, IN_PROGRESS, RECEIVED, then others), then
`created_at` ascending, then `id`. Unknown orderings still return 400 with the list of allowed
values.

## Required tests

- **Selector**: the `queue` order with mixed statuses and creation times.
- **API**: `?status=READY,IN_PROGRESS,RECEIVED&ordering=queue` returns that order. The 400
  message lists `queue`.
