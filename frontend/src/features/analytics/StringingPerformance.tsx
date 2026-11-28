import type { AnalyticsReport } from '../../api/reports'
import { formatCount, formatMoney } from '../../lib/format'

/** Orders, service revenue and direct costs for stringing in the period (FR-014). */
export function StringingPerformance({ stringing }: { stringing: AnalyticsReport['stringing'] }) {
  const stats = [
    { label: 'Stringing Orders', value: formatCount(stringing.orders), caption: 'Paid in full in this period' },
    { label: 'Service Revenue', value: formatMoney(stringing.revenue, { decimals: 0 }), caption: 'Incl. store-string discounts' },
    // Left out by the server without the cost permission (spec FR-002).
    ...(stringing.direct_cost !== undefined
      ? [{ label: 'Direct Costs', value: formatMoney(stringing.direct_cost, { decimals: 0 }), caption: 'Recorded materials' }]
      : []),
  ]
  return (
    <>
      <dl className="ar-stats">
        {stats.map((stat) => (
          <div key={stat.label} className="ar-stats__item">
            <dt className="ar-stats__label">{stat.label}</dt>
            <dd className="ar-stats__value">{stat.value}</dd>
            <dd className="ar-stats__caption">{stat.caption}</dd>
          </div>
        ))}
      </dl>
      {stringing.orders === 0 && <p className="ar-analytics__empty">No stringing orders in this period</p>}
    </>
  )
}
