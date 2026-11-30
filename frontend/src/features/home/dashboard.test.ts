import type { Product } from '../../api/catalog'
import { activeStringing, lastSevenDays, stockAlerts } from './dashboard'

const product = (id: number) => ({ id, name: `P${id}` }) as Product

describe('home view models', () => {
  it('lists out-of-stock products first, then low stock, up to the limit', () => {
    const alerts = stockAlerts([product(1)], [product(2), product(3), product(4), product(5), product(6)])
    expect(alerts.map((a) => [a.product.id, a.kind])).toEqual([
      [1, 'out'],
      [2, 'low'],
      [3, 'low'],
      [4, 'low'],
      [5, 'low'],
    ])
    expect(stockAlerts([], [])).toEqual([])
  })

  it('adds received and in-progress orders for Active Stringing', () => {
    expect(activeStringing({ all: 40, RECEIVED: 5, IN_PROGRESS: 6, READY: 3, COMPLETED: 20, CANCELLED: 6 })).toEqual({
      total: 11,
      received: 5,
      inProgress: 6,
      ready: 3,
    })
  })

  it('covers the 7 days ending today', () => {
    expect(lastSevenDays('2026-11-20')).toEqual({ from: '2026-11-14', to: '2026-11-20' })
    expect(lastSevenDays('2026-03-03')).toEqual({ from: '2026-02-25', to: '2026-03-03' })
  })
})
