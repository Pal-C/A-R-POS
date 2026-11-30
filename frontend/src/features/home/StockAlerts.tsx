import type { Product } from '../../api/catalog'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { formatCount } from '../../lib/format'
import { productType } from '../products/productDisplay'
import { stockAlerts } from './dashboard'

export interface StockAlertsProps {
  outOfStock: { count: number; results: Product[] }
  lowStock: { count: number; results: Product[] }
}

/** Low and out-of-stock counts and the most urgent products (specs/010 FR-007). */
export function StockAlerts({ outOfStock, lowStock }: StockAlertsProps) {
  const alerts = stockAlerts(outOfStock.results, lowStock.results)
  if (alerts.length === 0) return <p className="ar-home__empty">All products are in stock</p>
  return (
    <>
      <p className="ar-home__chips">
        <StatusBadge spec={{ label: `${formatCount(lowStock.count)} low stock`, tone: 'yellow' }} />
        <StatusBadge spec={{ label: `${formatCount(outOfStock.count)} out of stock`, tone: 'black' }} />
      </p>
      <ul className="ar-alerts" aria-label="Products to restock">
        {alerts.map(({ product, kind }) => {
          const meta = [productType(product), product.brand].filter(Boolean).join(' · ')
          return (
            <li key={product.id} className="ar-alerts__item">
              <span className="ar-alerts__name">
                <span className="ar-alerts__title" title={product.name}>
                  {product.name}
                </span>
                {meta && <span className="ar-alerts__meta">{meta}</span>}
              </span>
              <StatusBadge spec={{ label: `${formatCount(product.stock_quantity)} left`, tone: kind === 'out' ? 'black' : 'yellow' }} />
            </li>
          )
        })}
      </ul>
    </>
  )
}
