import { Link } from 'react-router'
import type { StringingOrderListItem } from '../../api/stringing'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { formatMoney } from '../../lib/format'
import { customerName, stringLabel } from '../stringing/stringingDisplay'
import { WORK_QUEUE_LIMIT } from './dashboard'

const truncated = (text: string) => (
  <span className="ar-truncate" title={text}>
    {text}
  </span>
)

const COLUMNS: Column<StringingOrderListItem>[] = [
  {
    key: 'order',
    header: 'Order ID',
    width: '12%',
    render: (o) => (
      <Link to={`/stringing?order=${o.id}`} aria-label={`Open order ${o.order_number}`}>
        {o.order_number}
      </Link>
    ),
  },
  { key: 'customer', header: 'Customer', width: '20%', render: (o) => truncated(customerName(o)) },
  { key: 'racket', header: 'Racket', width: '20%', render: (o) => truncated(o.racket_description) },
  { key: 'string', header: 'String / Tension', width: '22%', render: (o) => truncated(stringLabel(o)) },
  { key: 'status', header: 'Status', render: (o) => <StatusBadge domain="stringing" value={o.status} /> },
  { key: 'balance', header: 'Balance', className: 'text-nowrap', render: (o) => formatMoney(o.balance, { decimals: 0 }) },
]

export interface WorkQueueProps {
  orders: StringingOrderListItem[] | undefined
  isPending: boolean
  error: unknown
  onRetry: () => void
}

/** Open stringing orders, Ready first (specs/010 FR-008). */
export function WorkQueue({ orders, isPending, error, onRetry }: WorkQueueProps) {
  return (
    <DataTable
      caption="Stringing work queue"
      columns={COLUMNS}
      rows={orders?.slice(0, WORK_QUEUE_LIMIT)}
      rowKey={(o) => o.id}
      isPending={isPending}
      error={error}
      onRetry={onRetry}
      empty={<p className="ar-home__empty mb-0">No stringing orders in progress</p>}
    />
  )
}
