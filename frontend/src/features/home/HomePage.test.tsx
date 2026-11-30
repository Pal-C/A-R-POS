import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expectNoAxeViolations } from '../../test/axe'
import { makeAnalyticsReport, makeProduct, makeStringingOrder, page } from '../../test/fixtures'
import { api, asUser } from '../../test/handlers'
import { renderApp } from '../../test/renderApp'
import { server } from '../../test/server'

// 2026-11-20 10:00 in Manila.
const NOW = new Date('2026-11-20T02:00:00Z')

const counts = { all: 28, RECEIVED: 5, IN_PROGRESS: 6, READY: 3, COMPLETED: 12, CANCELLED: 2 }
const queue = [
  makeStringingOrder({ id: 125, order_number: 'SO-0125', status: 'READY', customer: { id: 1, full_name: 'Mika Reyes', phone_number: '', is_active: true }, racket_description: 'Duora 10', string_type: 'Nano 7', tension: '25 lbs', balance: '350.00' }),
  makeStringingOrder({ id: 127, order_number: 'SO-0127', status: 'IN_PROGRESS', customer: null, balance: '0.00' }),
]
const outOfStock = [makeProduct({ id: 1, name: 'Aerosonic', stock_quantity: 0, subcategory: 'String', brand: 'Yonex' })]
const lowStock = [
  makeProduct({ id: 2, name: 'Selkirk Amped', stock_quantity: 2, subcategory: 'Paddle', brand: 'Selkirk' }),
  makeProduct({ id: 3, name: 'Astrox 88D Pro', stock_quantity: 3, subcategory: 'Racket', brand: 'Yonex' }),
]

interface Seen {
  analytics: URL[]
  queue: URL[]
}

function serveHome(seen: Seen = { analytics: [], queue: [] }) {
  server.use(
    http.get(api('/reports/analytics/'), ({ request }) => {
      const url = new URL(request.url)
      seen.analytics.push(url)
      return HttpResponse.json({
        ...makeAnalyticsReport(),
        date_from: url.searchParams.get('date_from'),
        date_to: url.searchParams.get('date_to'),
        grouping: url.searchParams.get('grouping'),
      })
    }),
    http.get(api('/stringing/orders/status-counts/'), () => HttpResponse.json(counts)),
    http.get(api('/stringing/orders/'), ({ request }) => {
      seen.queue.push(new URL(request.url))
      return HttpResponse.json(page(queue, 11))
    }),
    http.get(api('/inventory/out-of-stock/'), () => HttpResponse.json(page(outOfStock))),
    http.get(api('/inventory/low-stock/'), () => HttpResponse.json(page(lowStock))),
  )
  return seen
}

const card = (label: string) => screen.getByRole('region', { name: label })
const periodRequest = (seen: Seen) => seen.analytics.findLast((url) => url.searchParams.get('date_to') !== '2026-11-20' || url.searchParams.get('date_from') !== '2026-11-14')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Home dashboard', () => {
  it('shows the store overview, actions, chart, stock alerts and work queue', async () => {
    asUser()
    const seen = serveHome()
    const { container } = renderApp('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument()
    expect(screen.getByText('Your store at a glance — sales, services and stock')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Store overview' })).toBeInTheDocument()

    await waitFor(() => expect(card('Sales Revenue')).toHaveTextContent('₱58,420Nov 1 – Nov 20'))
    expect(card('Transactions')).toHaveTextContent('142Completed this period')
    await waitFor(() => expect(card('Active Stringing')).toHaveTextContent('115 received · 6 in progress'))
    expect(card('Ready for Pickup')).toHaveTextContent('3Stringing orders to collect')
    expect(card('Sales Revenue')).not.toHaveTextContent('Gross')
    expect(screen.queryByText('Est. Gross Profit')).not.toBeInTheDocument()

    const params = seen.analytics.map((url) => url.searchParams.toString())
    expect(params).toContain('date_from=2026-11-01&date_to=2026-11-20&grouping=day')
    expect(params).toContain('date_from=2026-11-14&date_to=2026-11-20&grouping=day')

    expect(await screen.findByRole('table', { name: 'Sales by day, last 7 days' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View analytics' })).toHaveAttribute('href', '/analytics')

    const alerts = await screen.findByRole('list', { name: 'Products to restock' })
    expect(within(alerts).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'AerosonicString · Yonex0 left',
      'Selkirk AmpedPaddle · Selkirk2 left',
      'Astrox 88D ProRacket · Yonex3 left',
    ])
    expect(screen.getByText('2 low stock')).toBeInTheDocument()
    expect(screen.getByText('1 out of stock')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View inventory' })).toHaveAttribute('href', '/inventory')

    const table = await screen.findByRole('table', { name: 'Stringing work queue' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Order ID', 'Customer', 'Racket', 'String / Tension', 'Status', 'Balance'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('SO-0125Mika ReyesDuora 10Nano 7 @ 25 lbsReady for Pickup₱350')
    expect(rows[1]).toHaveTextContent('Walk-in')
    expect(within(rows[0]!).getByRole('link', { name: 'Open order SO-0125' })).toHaveAttribute('href', '/stringing?order=125')
    expect(seen.queue[0]!.searchParams.get('status')).toBe('READY,IN_PROGRESS,RECEIVED')
    expect(seen.queue[0]!.searchParams.get('ordering')).toBe('queue')
    expect(screen.getByRole('link', { name: 'View all 28 orders' })).toHaveAttribute('href', '/stringing')

    await expectNoAxeViolations(container)
  })

  it('links each quick action to its task', async () => {
    asUser()
    serveHome()
    renderApp('/')
    const actions = await screen.findByRole('navigation', { name: 'Quick actions' })

    expect(within(actions).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['New sale', '/sales/new'],
      ['New stringing order', '/stringing/new'],
      ['View pre-orders', '/preorders'],
      ['Add customer', '/customers?new=1'],
    ])
  })

  it('changes only the sales cards when the period changes', async () => {
    asUser()
    const seen = serveHome()
    const { user, currentPath } = renderApp('/')
    await waitFor(() => expect(card('Sales Revenue')).toHaveTextContent('₱58,420'))
    const queueRequests = seen.queue.length

    await user.click(screen.getByRole('button', { name: /^Period:/ }))
    await user.click(screen.getByRole('button', { name: 'This year' }))

    expect(currentPath()).toBe('/?from=2026-01-01&to=2026-11-20')
    // A long period still loads: Home asks for a grouping that fits.
    await waitFor(() => expect(periodRequest(seen)?.searchParams.toString()).toBe('date_from=2026-01-01&date_to=2026-11-20&grouping=month'))
    await waitFor(() => expect(card('Sales Revenue')).toHaveTextContent('Jan 1 – Nov 20'))
    expect(seen.queue.length).toBe(queueRequests)
  })

  it('does not keep the previous figures under an invalid period', async () => {
    asUser()
    serveHome()
    const { router } = renderApp('/')
    await waitFor(() => expect(card('Sales Revenue')).toHaveTextContent('₱58,420'))

    await router.navigate('/?from=2026-11-20&to=2026-11-01')

    expect(await screen.findByRole('alert')).toHaveTextContent('End date must be on or after the start date.')
    expect(card('Sales Revenue')).not.toHaveTextContent('₱58,420')
    expect(card('Transactions')).toHaveTextContent('—')
  })

  it('shows empty states', async () => {
    asUser()
    // The default handlers return no data for every Home section.
    renderApp('/')

    expect(await screen.findByText('No sales in the last 7 days')).toBeInTheDocument()
    expect(await screen.findByText('All products are in stock')).toBeInTheDocument()
    expect(await screen.findByText('No stringing orders in progress')).toBeInTheDocument()
    await waitFor(() => expect(card('Active Stringing')).toHaveTextContent('00 received · 0 in progress'))
  })

  it('keeps other sections working when one fails, with Retry', async () => {
    asUser()
    serveHome()
    let fail = true
    server.use(
      http.get(api('/inventory/low-stock/'), () =>
        fail ? HttpResponse.json({ detail: 'Server error' }, { status: 500 }) : HttpResponse.json(page(lowStock)),
      ),
    )
    const { user } = renderApp('/')

    const stock = (await screen.findByRole('heading', { name: 'Stock alerts' })).closest('section')!
    expect(await within(stock).findByRole('alert')).toBeInTheDocument()
    await waitFor(() => expect(card('Sales Revenue')).toHaveTextContent('₱58,420'))
    expect(await screen.findByRole('table', { name: 'Stringing work queue' })).toHaveTextContent('SO-0125')

    fail = false
    await user.click(within(stock).getByRole('button', { name: 'Retry' }))
    expect(await within(stock).findByRole('list', { name: 'Products to restock' })).toBeInTheDocument()
  })
})
