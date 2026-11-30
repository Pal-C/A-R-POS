import { useQuery } from '@tanstack/react-query'
import { Clock, Ribbon, ShoppingCart, Users, type LucideIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { inventoryApi, inventoryKeys } from '../../api/inventory'
import { stringingApi, stringingKeys, type StringingOrderListParams } from '../../api/stringing'
import { QueryState } from '../../components/QueryState'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { KpiCard } from '../../components/ui/KpiCard'
import { cx } from '../../lib/cx'
import { formatCount, formatMoney, todayInStore } from '../../lib/format'
import { BarChart } from '../analytics/BarChart'
import { useAnalytics } from '../analytics/hooks'
import { fittingGrouping, formatPeriodCaption, parsePeriod, validatePeriod, writePeriod } from '../analytics/period'
import { PeriodPicker } from '../analytics/PeriodPicker'
import { activeStringing, lastSevenDays, OPEN_STATUSES } from './dashboard'
import { StockAlerts } from './StockAlerts'
import { WorkQueue } from './WorkQueue'

const QUEUE_PARAMS: StringingOrderListParams = { status: OPEN_STATUSES, ordering: 'queue' }

const ACTIONS: { to: string; label: string; icon: LucideIcon; primary?: boolean }[] = [
  { to: '/sales/new', label: 'New sale', icon: ShoppingCart, primary: true },
  { to: '/stringing/new', label: 'New stringing order', icon: Ribbon },
  { to: '/preorders', label: 'View pre-orders', icon: Clock },
  { to: '/customers?new=1', label: 'Add customer', icon: Users },
]

/** A section's error with Retry, so one failure never hides the rest (FR-009). */
function SectionError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="ar-home__error">
      <QueryState isPending={false} error={error}>
        {null}
      </QueryState>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}

/** Home dashboard (specs/010-home-dashboard). Read-only; the period lives in the URL. */
export function HomePage() {
  const today = todayInStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const period = parsePeriod(searchParams, today)
  const grouping = fittingGrouping(period.from, period.to, 'day')
  const periodProblem = validatePeriod({ ...period, group: grouping })
  const periodValid = periodProblem === null
  const week = lastSevenDays(today)

  const sales = useAnalytics({ date_from: period.from, date_to: period.to, grouping }, periodValid)
  const weekSales = useAnalytics({ date_from: week.from, date_to: week.to, grouping: 'day' }, true)
  const counts = useQuery({ queryKey: stringingKeys.counts(), queryFn: () => stringingApi.statusCounts() })
  const queue = useQuery({ queryKey: stringingKeys.list(QUEUE_PARAMS), queryFn: () => stringingApi.list(QUEUE_PARAMS) })
  const outOfStock = useQuery({ queryKey: inventoryKeys.outOfStock(), queryFn: () => inventoryApi.outOfStock() })
  const lowStock = useQuery({ queryKey: inventoryKeys.lowStock(), queryFn: () => inventoryApi.lowStock() })

  // An invalid period disables the query, but kept data belongs to the previous period.
  const summary = periodValid ? sales.data?.summary : undefined
  const stringing = counts.data ? activeStringing(counts.data) : undefined
  const hasWeekSales = !!weekSales.data && weekSales.data.buckets.some((b) => Number(b.amount) !== 0)
  const stockError = outOfStock.error ?? lowStock.error

  return (
    <div className="ar-home">
      <div className="ar-home__head">
        <h2 className="ar-home__title">Store overview</h2>
        <PeriodPicker
          from={period.from}
          to={period.to}
          today={today}
          onApply={(from, to) => setSearchParams(writePeriod(searchParams, { from, to, group: 'day' }, today))}
        />
      </div>

      <div className={cx('ar-kpis', 'ar-home__kpis', sales.isPlaceholderData && 'ar-home__kpis--stale')}>
        <KpiCard
          label="Sales Revenue"
          value={summary ? formatMoney(summary.sales_revenue, { decimals: 0 }) : '—'}
          caption={formatPeriodCaption(period.from, period.to)}
          highlight
          isPending={periodValid && sales.isPending}
        />
        <KpiCard
          label="Transactions"
          value={summary ? formatCount(summary.completed_transactions) : '—'}
          caption="Completed this period"
          isPending={periodValid && sales.isPending}
        />
        <KpiCard
          label="Active Stringing"
          value={stringing ? formatCount(stringing.total) : '—'}
          caption={stringing ? `${formatCount(stringing.received)} received · ${formatCount(stringing.inProgress)} in progress` : 'Received and in progress'}
          isPending={counts.isPending}
        />
        <KpiCard
          label="Ready for Pickup"
          value={stringing ? formatCount(stringing.ready) : '—'}
          caption="Stringing orders to collect"
          isPending={counts.isPending}
        />
      </div>
      {periodProblem && (
        <div className="alert alert-warning ar-alert" role="alert">
          {periodProblem.message}
        </div>
      )}
      {!!sales.error && <SectionError error={sales.error} onRetry={() => void sales.refetch()} />}
      {!!counts.error && <SectionError error={counts.error} onRetry={() => void counts.refetch()} />}

      <nav className="ar-home__actions" aria-label="Quick actions">
        {ACTIONS.map(({ to, label, icon: Icon, primary }) => (
          <Link key={to} to={to} className={cx('btn ar-btn', primary ? 'ar-btn--primary' : 'ar-btn--secondary')}>
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <div className="ar-home__grid">
        <Card title="Sales by day" aside={<Link to="/analytics">View analytics</Link>}>
          <p className="ar-home__subtitle">Last 7 days · Sales revenue (₱)</p>
          {weekSales.error ? (
            <SectionError error={weekSales.error} onRetry={() => void weekSales.refetch()} />
          ) : weekSales.isPending ? (
            <QueryState isPending error={null} loadingText="Loading sales…">
              {null}
            </QueryState>
          ) : hasWeekSales ? (
            <BarChart title="Sales by day, last 7 days" buckets={weekSales.data!.buckets} group="day" from={week.from} to={week.to} />
          ) : (
            <p className="ar-home__empty">No sales in the last 7 days</p>
          )}
        </Card>

        <Card title="Stock alerts" aside={<Link to="/inventory">View inventory</Link>}>
          {stockError ? (
            <SectionError
              error={stockError}
              onRetry={() => {
                void outOfStock.refetch()
                void lowStock.refetch()
              }}
            />
          ) : outOfStock.data && lowStock.data ? (
            <StockAlerts outOfStock={outOfStock.data} lowStock={lowStock.data} />
          ) : (
            <QueryState isPending error={null} loadingText="Loading stock…">
              {null}
            </QueryState>
          )}
        </Card>
      </div>

      <Card
        title="Stringing work queue"
        aside={<Link to="/stringing">{counts.data ? `View all ${formatCount(counts.data.all)} orders` : 'View all orders'}</Link>}
      >
        <WorkQueue orders={queue.data?.results} isPending={queue.isPending} error={queue.error} onRetry={() => void queue.refetch()} />
      </Card>
    </div>
  )
}
