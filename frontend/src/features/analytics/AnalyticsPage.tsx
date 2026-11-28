import { Download } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { QueryState } from '../../components/QueryState'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { KpiCard } from '../../components/ui/KpiCard'
import { StatusChips } from '../../components/ui/StatusChips'
import { cx } from '../../lib/cx'
import { formatCount, formatMoney, todayInStore } from '../../lib/format'
import type { Grouping } from '../../api/reports'
import { analyticsCsv, analyticsFileName, downloadText } from './analyticsCsv'
import { BarChart } from './BarChart'
import { BestSellers } from './BestSellers'
import { useAnalytics } from './hooks'
import { chartTitle, fittingGrouping, formatPeriodCaption, GROUPINGS, parsePeriod, validatePeriod, writePeriod, type Period } from './period'
import { PeriodPicker } from './PeriodPicker'
import { RevenueMix } from './RevenueMix'
import { StringingPerformance } from './StringingPerformance'

/** Reports & Analytics (specs/009-analytics). Read-only; the period lives in the URL. */
export function AnalyticsPage() {
  const today = todayInStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const period = parsePeriod(searchParams, today)
  const problem = validatePeriod(period)
  const report = useAnalytics({ date_from: period.from, date_to: period.to, grouping: period.group }, !problem)
  const data = problem ? undefined : report.data
  const update = (next: Partial<Period>) => setSearchParams(writePeriod(searchParams, { ...period, ...next }, today))

  const groupLabel = GROUPINGS.find((g) => g.value === period.group)!.label
  const isPending = !problem && report.isPending
  const hasChartData = !!data && data.buckets.some((b) => Number(b.amount) !== 0)

  return (
    <div className="ar-analytics">
      <div className="ar-toolbar">
        <PeriodPicker from={period.from} to={period.to} today={today} onApply={(from, to) => update({ from, to, group: fittingGrouping(from, to, period.group) })} />
        <StatusChips
          label="Group by"
          items={GROUPINGS.map((g) => ({ value: g.value, label: g.label }))}
          value={period.group}
          onChange={(group) => update({ group: group as Grouping })}
        />
        <span className="ar-toolbar__spacer" />
        <Button
          variant="secondary"
          icon={Download}
          disabled={!data || report.isPlaceholderData}
          onClick={() => data && downloadText(analyticsCsv(data), analyticsFileName(data))}
        >
          Export report
        </Button>
      </div>

      {problem && (
        <div className="alert alert-warning ar-alert" role="alert">
          {problem.message}
        </div>
      )}

      {!problem && (report.error || isPending) && (
        <div className="ar-analytics__state">
          <QueryState isPending={isPending} error={report.error} loadingText="Loading report…">
            {null}
          </QueryState>
          {!!report.error && (
            <Button variant="secondary" onClick={() => void report.refetch()}>
              Retry
            </Button>
          )}
        </div>
      )}

      {data && !report.error && (
        <div className={cx('ar-analytics__body', report.isPlaceholderData && 'ar-analytics__body--stale')} aria-busy={report.isPlaceholderData || undefined}>
          <div className="ar-kpis">
            <KpiCard label="Sales Revenue" value={formatMoney(data.summary.sales_revenue, { decimals: 0 })} caption="Cancelled sales excluded" highlight />
            <KpiCard
              label="Completed Transactions"
              value={formatCount(data.summary.completed_transactions)}
              caption={formatPeriodCaption(data.date_from, data.date_to)}
            />
            {data.summary.gross_profit !== undefined && (
              <KpiCard label="Est. Gross Profit" value={formatMoney(data.summary.gross_profit, { decimals: 0 })} caption="Revenue minus recorded costs" />
            )}
            <KpiCard
              label="Service Revenue"
              value={formatMoney(data.summary.service_revenue, { decimals: 0 })}
              caption={`${formatCount(data.summary.service_orders)} stringing ${data.summary.service_orders === 1 ? 'order' : 'orders'}`}
            />
          </div>

          <div className="ar-analytics__grid">
            <Card title={chartTitle(data.grouping)} aside={`${groupLabel} (₱)`}>
              {hasChartData ? (
                <BarChart title={chartTitle(data.grouping)} buckets={data.buckets} group={data.grouping} from={data.date_from} to={data.date_to} />
              ) : (
                <p className="ar-analytics__empty">No sales in this period</p>
              )}
            </Card>
            <Card title="Best-Selling Products">
              <BestSellers products={data.top_products} />
            </Card>
            <Card title="Stringing Performance">
              <StringingPerformance stringing={data.stringing} />
            </Card>
            <Card title="Revenue Mix">
              <RevenueMix mix={data.revenue_mix} />
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
