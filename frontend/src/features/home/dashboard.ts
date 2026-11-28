import type { Product } from '../../api/catalog'
import type { StringingStatusCounts } from '../../api/stringing'
import { addDays } from '../analytics/period'

export const STOCK_ALERT_LIMIT = 5
export const WORK_QUEUE_LIMIT = 5
/** Open stringing orders, in work-queue order (specs/010 FR-008). */
export const OPEN_STATUSES = 'READY,IN_PROGRESS,RECEIVED'

export interface StockAlert {
  product: Product
  kind: 'out' | 'low'
}

/** Out-of-stock products first, then low stock (already lowest first), at most `limit`. */
export function stockAlerts(outOfStock: Product[], lowStock: Product[], limit = STOCK_ALERT_LIMIT): StockAlert[] {
  return [
    ...outOfStock.map((product) => ({ product, kind: 'out' as const })),
    ...lowStock.map((product) => ({ product, kind: 'low' as const })),
  ].slice(0, limit)
}

/** The Active Stringing and Ready for Pickup cards (FR-004). */
export function activeStringing(counts: StringingStatusCounts) {
  return {
    total: counts.RECEIVED + counts.IN_PROGRESS,
    received: counts.RECEIVED,
    inProgress: counts.IN_PROGRESS,
    ready: counts.READY,
  }
}

/** The 7 store-local days ending today (FR-006). */
export function lastSevenDays(today: string): { from: string; to: string } {
  return { from: addDays(today, -6), to: today }
}
