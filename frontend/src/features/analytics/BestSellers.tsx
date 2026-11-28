import type { TopProduct } from '../../api/reports'
import { cx } from '../../lib/cx'
import { formatCount, formatMoney } from '../../lib/format'

/** Ranked top products by units sold (FR-013). */
export function BestSellers({ products }: { products: TopProduct[] }) {
  if (products.length === 0) return <p className="ar-analytics__empty">No sales in this period</p>
  return (
    <ol className="ar-ranking" aria-label="Best-selling products">
      {products.map((product, i) => (
        <li key={product.product_id} className="ar-ranking__item">
          <span className={cx('ar-ranking__rank', i === 0 && 'ar-ranking__rank--first')} aria-hidden="true">
            {i + 1}
          </span>
          <span className="ar-ranking__name">
            <span className="visually-hidden">Rank {i + 1}: </span>
            {product.name}
            <span className="ar-ranking__units">{formatCount(product.units_sold)} sold</span>
          </span>
          <span className="ar-ranking__revenue">{formatMoney(product.revenue, { decimals: 0 })}</span>
        </li>
      ))}
    </ol>
  )
}
