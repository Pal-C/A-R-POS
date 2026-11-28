# Data Model: Home Dashboard

No new tables, fields or migrations.

## Stringing list ordering (`stringing.selectors.ORDERINGS`)

| Value | Order |
|---|---|
| `queue` (new) | status rank (READY 0, IN_PROGRESS 1, RECEIVED 2, others 3), `created_at` ascending, `id` ascending |

## Frontend view models (`features/home/`)

- `StockAlert`: `{ product: Product; kind: 'out' | 'low' }`. Built by `stockAlerts(out, low, 5)`:
  out-of-stock products first (as listed), then low-stock products (stock ascending), at most 5.
- `activeStringing(counts)`: `{ total: RECEIVED + IN_PROGRESS, received, inProgress, ready }`
  from `StringingStatusCounts`.
- `lastSevenDays(today)`: `{ from: today − 6 days, to: today }`.
