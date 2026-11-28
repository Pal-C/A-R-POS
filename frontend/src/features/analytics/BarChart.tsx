import type { AnalyticsBucket, Grouping } from '../../api/reports'
import { cx } from '../../lib/cx'
import { formatMoney } from '../../lib/format'
import { compactMoney, highestIndex } from './chartMath'
import { bucketFullLabel, bucketLabel } from './period'

/** Above this many bars, value labels use the short form (₱7.9k). */
const FULL_LABEL_LIMIT = 12
/** At most this many axis labels; the table view and tooltips carry the rest. */
const AXIS_LABEL_LIMIT = 16

export interface BarChartProps {
  title: string
  buckets: AnalyticsBucket[]
  group: Grouping
  from: string
  to: string
}

/**
 * Single-series revenue bars (research R7): value labels above each bar, the
 * highest bar in navy and bold, and a visually hidden table with every value
 * for screen readers (FR-019). Bars also show their full value on hover.
 */
export function BarChart({ title, buckets, group, from, to }: BarChartProps) {
  const amounts = buckets.map((b) => Number(b.amount))
  const max = Math.max(0, ...amounts)
  const top = highestIndex(amounts)
  const compact = buckets.length > FULL_LABEL_LIMIT
  const step = Math.ceil(buckets.length / AXIS_LABEL_LIMIT)
  const period = { from, to, count: buckets.length }

  return (
    <figure className="ar-bars">
      <ol className="ar-bars__plot" aria-hidden="true" style={{ ['--ar-bar-count' as string]: buckets.length }}>
        {buckets.map((bucket, i) => {
          const amount = amounts[i]!
          const height = max > 0 && amount > 0 ? Math.max((amount / max) * 100, 2) : 0
          return (
            <li
              key={bucket.start}
              className={cx('ar-bars__item', i === top && 'ar-bars__item--highest')}
              title={`${bucketFullLabel(bucket.start, group)}: ${formatMoney(bucket.amount)}`}
            >
              <span className="ar-bars__value">{compact ? compactMoney(amount) : formatMoney(amount, { decimals: 0 })}</span>
              <span className="ar-bars__track">
                <span className="ar-bars__bar" style={{ height: `${height}%` }} />
              </span>
              <span className="ar-bars__label">{i % step === 0 ? bucketLabel(bucket.start, group, period) : ''}</span>
            </li>
          )
        })}
      </ol>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Sales</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket, i) => (
            <tr key={bucket.start}>
              <th scope="row">{bucketFullLabel(bucket.start, group)}</th>
              <td>
                {formatMoney(bucket.amount)}
                {i === top ? ' (highest)' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
