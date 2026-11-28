import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expectNoAxeViolations } from '../../test/axe'
import { makeAnalyticsReport } from '../../test/fixtures'
import { api, asUser } from '../../test/handlers'
import { renderApp } from '../../test/renderApp'
import { server } from '../../test/server'

// 2026-11-20 10:00 in Manila.
const NOW = new Date('2026-11-20T02:00:00Z')

function serveReport(onRequest?: (url: URL) => void, report = makeAnalyticsReport()) {
  server.use(
    http.get(api('/reports/analytics/'), ({ request }) => {
      const url = new URL(request.url)
      onRequest?.(url)
      return HttpResponse.json({
        ...report,
        date_from: url.searchParams.get('date_from'),
        date_to: url.searchParams.get('date_to'),
        grouping: url.searchParams.get('grouping'),
      })
    }),
  )
}

const card = (label: string) => screen.getByRole('region', { name: label })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Analytics page', () => {
  it('shows this month to date with the four cards and panels', async () => {
    asUser()
    const urls: URL[] = []
    serveReport((url) => urls.push(url))
    const { container } = renderApp('/analytics')

    expect(await screen.findByRole('heading', { level: 1, name: 'Reports & Analytics' })).toBeInTheDocument()
    expect(screen.getByText('Sales, profit and stringing performance for the selected period')).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /Analytics/ })).toHaveAttribute('aria-current', 'page')

    expect(await screen.findByRole('region', { name: 'Sales Revenue' })).toHaveTextContent('₱58,420Cancelled sales excluded')
    expect(urls[0]!.searchParams.toString()).toBe('date_from=2026-11-01&date_to=2026-11-20&grouping=day')
    expect(card('Completed Transactions')).toHaveTextContent('142Nov 1 – Nov 20')
    expect(card('Est. Gross Profit')).toHaveTextContent('₱21,350Revenue minus recorded costs')
    expect(card('Service Revenue')).toHaveTextContent('₱9,80028 stringing orders')
    expect(screen.getByRole('button', { name: 'Period: Nov 1 – Nov 20, 2026. Change period' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Daily' })).toHaveAttribute('aria-pressed', 'true')

    expect(screen.getByRole('heading', { name: 'Sales by Day' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Sales by Day' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Best-selling products' })).toHaveTextContent('BG66 Ultimax')
    expect(screen.getByRole('heading', { name: 'Stringing Performance' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Revenue Mix' })).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })

  it('hides profit and direct costs when the server leaves them out', async () => {
    asUser()
    const report = makeAnalyticsReport()
    const summary = { ...report.summary }
    delete summary.gross_profit
    serveReport(undefined, { ...report, summary, stringing: { orders: 28, revenue: '9800.00' } })
    renderApp('/analytics')

    expect(await screen.findByRole('region', { name: 'Sales Revenue' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Est. Gross Profit' })).not.toBeInTheDocument()
    expect(screen.queryByText('Direct Costs')).not.toBeInTheDocument()
  })

  it('shows empty panels for a period with no data', async () => {
    asUser()
    serveReport(
      undefined,
      makeAnalyticsReport({
        summary: { sales_revenue: '0.00', completed_transactions: 0, gross_profit: '0.00', service_revenue: '0.00', service_orders: 0 },
        buckets: [{ start: '2026-11-01', amount: '0.00' }],
        top_products: [],
        stringing: { orders: 0, revenue: '0.00', direct_cost: '0.00' },
        revenue_mix: { product_sales: '0.00', service_revenue: '0.00' },
      }),
    )
    renderApp('/analytics')

    expect(await screen.findByRole('region', { name: 'Sales Revenue' })).toHaveTextContent('₱0')
    expect(card('Service Revenue')).toHaveTextContent('0 stringing orders')
    expect(screen.getAllByText('No sales in this period')).toHaveLength(2)
    expect(screen.getByText('No stringing orders in this period')).toBeInTheDocument()
  })

  it('shows an error with Retry', async () => {
    asUser()
    let fail = true
    server.use(
      http.get(api('/reports/analytics/'), () =>
        fail ? HttpResponse.json({ detail: 'Server error' }, { status: 500 }) : HttpResponse.json(makeAnalyticsReport()),
      ),
    )
    const { user } = renderApp('/analytics')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('region', { name: 'Sales Revenue' })).toBeInTheDocument()
  })

  it('changes grouping and keeps it in the URL', async () => {
    asUser()
    const urls: URL[] = []
    serveReport((url) => urls.push(url))
    const { user, currentPath } = renderApp('/analytics')
    await screen.findByRole('region', { name: 'Sales Revenue' })

    await user.click(screen.getByRole('button', { name: 'Monthly' }))

    await waitFor(() => expect(urls.at(-1)!.searchParams.get('grouping')).toBe('month'))
    expect(currentPath()).toBe('/analytics?group=month')
    expect(await screen.findByRole('heading', { name: 'Sales by Month' })).toBeInTheDocument()
  })

  it('restores the period from the URL', async () => {
    asUser()
    const urls: URL[] = []
    serveReport((url) => urls.push(url))
    renderApp('/analytics?from=2026-01-01&to=2026-11-20&group=year')

    expect(await screen.findByRole('heading', { name: 'Sales by Year' })).toBeInTheDocument()
    expect(urls[0]!.searchParams.toString()).toBe('date_from=2026-01-01&date_to=2026-11-20&grouping=year')
    expect(screen.getByRole('button', { name: /Period: Jan 1 – Nov 20, 2026/ })).toBeInTheDocument()
  })

  it('asks for another view instead of loading a daily chart over 92 days', async () => {
    asUser()
    const urls: URL[] = []
    serveReport((url) => urls.push(url))
    const { user } = renderApp('/analytics?from=2026-01-01&to=2026-11-20')

    expect(await screen.findByRole('alert')).toHaveTextContent('Daily view covers up to 92 days. Choose Monthly or Yearly, or a shorter period.')
    expect(urls).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Export report' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Monthly' }))
    expect(await screen.findByRole('heading', { name: 'Sales by Month' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('picks a preset or a custom range from the period picker', async () => {
    asUser()
    const urls: URL[] = []
    serveReport((url) => urls.push(url))
    const { user, currentPath } = renderApp('/analytics')
    await screen.findByRole('region', { name: 'Sales Revenue' })
    const periodButton = () => screen.getByRole('button', { name: /^Period:/ })

    await user.click(periodButton())
    await user.click(screen.getByRole('button', { name: 'Last month' }))
    expect(currentPath()).toBe('/analytics?from=2026-10-01&to=2026-10-31')
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('date_from')).toBe('2026-10-01'))
    expect(periodButton()).toHaveFocus()

    await user.click(periodButton())
    const start = screen.getByLabelText('Start date')
    const end = screen.getByLabelText('End date')
    await user.clear(start)
    await user.type(start, '2026-11-10')
    await user.clear(end)
    await user.type(end, '2026-11-05')
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(screen.getByText('End date must be on or after the start date.')).toBeInTheDocument()
    expect(currentPath()).toBe('/analytics?from=2026-10-01&to=2026-10-31')

    await user.clear(end)
    await user.type(end, '2026-11-15')
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(currentPath()).toBe('/analytics?from=2026-11-10&to=2026-11-15')
    expect(periodButton()).toHaveAccessibleName('Period: Nov 10 – Nov 15, 2026. Change period')

    await user.click(periodButton())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group', { name: 'Choose period' })).not.toBeInTheDocument()
    expect(periodButton()).toHaveFocus()
  })

  it('switches to Monthly when a long preset is picked in Daily view', async () => {
    asUser()
    const urls: URL[] = []
    serveReport((url) => urls.push(url))
    const { user, currentPath } = renderApp('/analytics')
    await screen.findByRole('region', { name: 'Sales Revenue' })

    await user.click(screen.getByRole('button', { name: /^Period:/ }))
    await user.click(screen.getByRole('button', { name: 'This year' }))

    expect(currentPath()).toBe('/analytics?from=2026-01-01&to=2026-11-20&group=month')
    expect(await screen.findByRole('heading', { name: 'Sales by Month' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('exports the report as CSV', async () => {
    asUser()
    serveReport()
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:report')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('ace-rally-report-2026-11-01-to-2026-11-20.csv')
    })
    const { user } = renderApp('/analytics')
    await screen.findByRole('region', { name: 'Sales Revenue' })

    await user.click(screen.getByRole('button', { name: 'Export report' }))

    expect(click).toHaveBeenCalledTimes(1)
    const text = await createObjectURL.mock.calls[0]![0].text()
    expect(text).toContain('Sales Revenue (PHP),58420')
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:report'), { timeout: 2000 })
    click.mockRestore()
  })
})
