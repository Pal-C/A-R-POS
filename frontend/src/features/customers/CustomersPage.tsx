import { Plus, RotateCcw, SquarePen, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { CustomerListParams, CustomerRow } from '../../api/customers'
import { isApiError } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { FilterMenu, type FilterDefinition } from '../../components/ui/FilterMenu'
import { IconButton } from '../../components/ui/IconButton'
import { Pagination } from '../../components/ui/Pagination'
import { SearchBox } from '../../components/ui/SearchBox'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { formatCount } from '../../lib/format'
import { CustomerFormDialog } from './CustomerFormDialog'
import { CUSTOMERS_PAGE_SIZE, useCustomers } from './hooks'
import { RemoveCustomerDialog } from './RemoveCustomerDialog'
import { RestoreCustomerDialog } from './RestoreCustomerDialog'

export const ARCHIVE_PERMISSION = 'customers.archive_customer'

type CustomerStatus = NonNullable<CustomerListParams['status']>

/** "Archived" is shown as "Removed" (research R4); the URL keeps the API value. */
const FILTERS: FilterDefinition[] = [
  {
    name: 'status',
    label: 'Status',
    defaultValue: 'active',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'archived', label: 'Removed' },
      { value: 'all', label: 'All' },
    ],
  },
]

type DialogState =
  | { kind: 'add' }
  | { kind: 'edit'; customer: CustomerRow }
  | { kind: 'remove'; customer: CustomerRow }
  | { kind: 'restore'; customer: CustomerRow }
  | null

const dash = (value: string) => value.trim() || '—'

/** Customers list (US1–US5). Search, status filter and page live in the URL. */
export function CustomersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { hasPermission } = useAuth()
  const canRemove = hasPermission(ARCHIVE_PERMISSION)
  // `?new=1` (Home's Add Customer) opens the Add dialog once (specs/010 R4).
  const [dialog, setDialog] = useState<DialogState>(() => (searchParams.get('new') === '1' ? { kind: 'add' } : null))
  useEffect(() => {
    if (!searchParams.has('new')) return
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const params: CustomerListParams = useMemo(() => {
    const status = searchParams.get('status')
    return {
      page: Number(searchParams.get('page')) || 1,
      search: searchParams.get('search') || undefined,
      status: status === 'archived' || status === 'all' ? (status as CustomerStatus) : undefined,
    }
  }, [searchParams])
  const customers = useCustomers(params)
  const page = params.page ?? 1
  const hasFilters = !!params.search || !!params.status

  const update = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(changes)) {
      if (value && !(key === 'status' && value === 'active')) next.set(key, value)
      else next.delete(key)
    }
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next)
  }

  // A removal or a stale bookmark can leave us past the last page (research R6). The server
  // answers 404 for a page past the end, so step back one page until a page loads.
  const pastLastPage = page > 1 && isApiError(customers.error) && customers.error.kind === 'not_found'
  useEffect(() => {
    if (!pastLastPage) return
    const next = new URLSearchParams(searchParams)
    if (page > 2) next.set('page', String(page - 1))
    else next.delete('page')
    setSearchParams(next, { replace: true })
  }, [pastLastPage, page, searchParams, setSearchParams])

  const columns: Column<CustomerRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: '30%',
      render: (c) => (
        <span className="d-inline-flex align-items-center gap-2 mw-100">
          <span className="ar-truncate fw-semibold" title={c.full_name}>
            {c.full_name}
          </span>
          {!c.is_active && <StatusBadge domain="customer" value="archived" />}
        </span>
      ),
    },
    { key: 'sales', header: 'Sales', render: (c) => formatCount(c.sales_count) },
    {
      key: 'address',
      header: 'Address',
      width: '30%',
      render: (c) => (
        <span className="ar-truncate" title={c.address || undefined}>
          {dash(c.address)}
        </span>
      ),
    },
    { key: 'contact', header: 'Contact No.', className: 'text-nowrap', render: (c) => dash(c.phone_number) },
  ]

  const clearAll = () => setSearchParams(new URLSearchParams())

  return (
    <div className="ar-page">
      <div className="ar-toolbar">
        <SearchBox value={params.search ?? ''} onChange={(search) => update({ search })} placeholder="Search by name, number" />
        <FilterMenu filters={FILTERS} values={{ status: params.status ?? 'active' }} onChange={(name, value) => update({ [name]: value })} onClear={() => update({ status: undefined })} />
        <span className="ar-toolbar__spacer" />
        <Button icon={Plus} onClick={() => setDialog({ kind: 'add' })}>
          Add customer
        </Button>
      </div>
      <DataTable
        caption="Customers"
        columns={columns}
        rows={customers.data?.results}
        rowKey={(c) => c.id}
        rowActions={(c) => (
          <>
            <IconButton icon={SquarePen} label={`Edit ${c.full_name}`} onClick={() => setDialog({ kind: 'edit', customer: c })} />
            {canRemove &&
              (c.is_active ? (
                <IconButton icon={X} label={`Remove ${c.full_name}`} onClick={() => setDialog({ kind: 'remove', customer: c })} />
              ) : (
                <IconButton icon={RotateCcw} label={`Restore ${c.full_name}`} onClick={() => setDialog({ kind: 'restore', customer: c })} />
              ))}
          </>
        )}
        isPending={customers.isPending}
        error={pastLastPage ? null : customers.error}
        onRetry={() => void customers.refetch()}
        empty={
          hasFilters ? (
            <>
              <p className="mb-0">No customers match your search or filter.</p>
              <Button variant="secondary" onClick={clearAll}>
                Clear search and filter
              </Button>
            </>
          ) : (
            <>
              <p className="mb-0">No customers yet.</p>
              <Button icon={Plus} onClick={() => setDialog({ kind: 'add' })}>
                Add customer
              </Button>
            </>
          )
        }
      />
      {customers.data && customers.data.count > 0 && (
        <Pagination page={page} pageSize={CUSTOMERS_PAGE_SIZE} count={customers.data.count} noun="customers" onPageChange={(p) => update({ page: String(p) })} />
      )}

      {dialog?.kind === 'add' && <CustomerFormDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === 'edit' && <CustomerFormDialog customer={dialog.customer} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'remove' && <RemoveCustomerDialog customer={dialog.customer} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'restore' && <RestoreCustomerDialog customer={dialog.customer} onClose={() => setDialog(null)} />}
    </div>
  )
}
