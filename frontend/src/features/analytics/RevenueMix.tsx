import type { AnalyticsReport } from '../../api/reports'
import { formatMoney } from '../../lib/format'
import { share } from './chartMath'

/**
 * Product sales against service revenue as one split bar with a legend that
 * carries both amounts and percentages, so colour is never the only cue (FR-015).
 */
export function RevenueMix({ mix }: { mix: AnalyticsReport['revenue_mix'] }) {
  const products = Math.max(Number(mix.product_sales), 0)
  const services = Math.max(Number(mix.service_revenue), 0)
  const total = products + services
  const segments = [
    { key: 'products', label: 'Product sales', amount: mix.product_sales, pct: share(products, total) },
    { key: 'services', label: 'Service revenue', amount: mix.service_revenue, pct: share(services, total) },
  ]
  return (
    <>
      <div className="ar-mix" aria-hidden="true">
        {segments.map((segment) =>
          segment.pct > 0 ? (
            <span key={segment.key} className={`ar-mix__segment ar-mix__segment--${segment.key}`} style={{ width: `${segment.pct}%` }} />
          ) : null,
        )}
      </div>
      <ul className="ar-mix__legend">
        {segments.map((segment) => (
          <li key={segment.key} className="ar-mix__legend-item">
            <span className={`ar-mix__dot ar-mix__dot--${segment.key}`} aria-hidden="true" />
            <span className="ar-mix__label">
              {segment.label}
              {total > 0 && <span className="ar-mix__pct"> {Math.round(segment.pct)}%</span>}
            </span>
            <span className="ar-mix__amount">{formatMoney(segment.amount, { decimals: 0 })}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
