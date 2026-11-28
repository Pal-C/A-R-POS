import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expectNoAxeViolations } from '../../test/axe'
import { makeCustomer, makeCustomerRow, page } from '../../test/fixtures'
import { api, asUser, staffUser } from '../../test/handlers'
import { renderApp } from '../../test/renderApp'
import { server } from '../../test/server'

const manager = { ...staffUser, permissions: ['customers.archive_customer', 'customers.delete_customer'] }
const natasha = makeCustomerRow({ id: 12, full_name: 'Natasha Hams', sales_count: 5, address: 'Cebu City', phone_number: '09982572933' })
const bare = makeCustomerRow({ id: 13, full_name: 'Polly Pocket', sales_count: 0, address: '', phone_number: '' })
const removed = makeCustomerRow({ id: 14, full_name: 'Old Ana', is_active: false })

function serveCustomers(onRequest?: (url: URL) => void, results = [natasha, bare], count?: number) {
  server.use(
    http.get(api('/customers/'), ({ request }) => {
      onRequest?.(new URL(request.url))
      return HttpResponse.json(page(results, count))
    }),
  )
}

const rowOf = async (name: string) => (await screen.findByText(name, { selector: 'span' })).closest('tr')!

describe('Customers list', () => {
  it('shows name, sales, address and contact number, with dashes for blanks', async () => {
    asUser()
    serveCustomers()
    renderApp('/customers')

    expect(await screen.findByRole('heading', { level: 1, name: 'Customers' })).toBeInTheDocument()
    expect(screen.getByText('View customers and their details.')).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: 'Customers' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Sales', 'Address', 'Contact No.', 'Actions'])
    const row = await rowOf('Natasha Hams')
    expect(row).toHaveTextContent('5')
    expect(row).toHaveTextContent('Cebu City')
    expect(row).toHaveTextContent('09982572933')
    expect(await rowOf('Polly Pocket')).toHaveTextContent('Polly Pocket0——')
    expect(screen.getByText('Showing 1–2 of 2 customers')).toBeInTheDocument()
  })

  it('searches and pages through the URL', async () => {
    asUser()
    const urls: URL[] = []
    serveCustomers((url) => urls.push(url), [natasha], 42)
    const { user, currentPath } = renderApp('/customers')
    await rowOf('Natasha Hams')
    expect(screen.getByText('Showing 1–20 of 42 customers')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Page 2' }))
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('page')).toBe('2'))
    await user.type(screen.getByLabelText('Search by name, number'), 'nat')
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('search')).toBe('nat'))
    expect(currentPath()).toBe('/customers?search=nat')
  })

  it('opens Add Customer from Home and drops ?new=1', async () => {
    asUser()
    serveCustomers()
    const { currentPath } = renderApp('/customers?new=1')

    expect(await screen.findByRole('dialog', { name: 'Add Customer' })).toBeInTheDocument()
    await waitFor(() => expect(currentPath()).toBe('/customers'))
  })

  it('restores search and page from the URL', async () => {
    asUser()
    const urls: URL[] = []
    serveCustomers((url) => urls.push(url), [natasha], 42)
    renderApp('/customers?search=nat&page=2')
    await rowOf('Natasha Hams')
    expect(urls.at(-1)!.searchParams.get('search')).toBe('nat')
    expect(urls.at(-1)!.searchParams.get('page')).toBe('2')
    expect(screen.getByLabelText('Search by name, number')).toHaveValue('nat')
  })

  it('moves to the last page when the current page is past the end', async () => {
    asUser()
    server.use(
      http.get(api('/customers/'), ({ request }) =>
        ['3', '4'].includes(new URL(request.url).searchParams.get('page') ?? '')
          ? HttpResponse.json({ detail: 'Invalid page.' }, { status: 404 })
          : HttpResponse.json(page([natasha], 40)),
      ),
    )
    const { currentPath } = renderApp('/customers?page=4')
    await waitFor(() => expect(currentPath()).toBe('/customers?page=2'))
    await rowOf('Natasha Hams')
  })

  it('shows empty, no-match and error states', async () => {
    asUser()
    serveCustomers(undefined, [])
    const { unmount } = renderApp('/customers')
    expect(await screen.findByText('No customers yet.')).toBeInTheDocument()
    unmount()

    const { user, currentPath, unmount: unmount2 } = renderApp('/customers?search=zzz')
    expect(await screen.findByText('No customers match your search or filter.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear search and filter' }))
    expect(currentPath()).toBe('/customers')
    unmount2()

    let fail = true
    server.use(http.get(api('/customers/'), () => (fail ? HttpResponse.error() : HttpResponse.json(page([natasha])))))
    const third = renderApp('/customers?status=all')
    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument()
    fail = false
    await third.user.click(screen.getByRole('button', { name: 'Retry' }))
    await rowOf('Natasha Hams')
  })

  it('filters by status, showing Removed customers with a badge and Restore', async () => {
    asUser(manager)
    const urls: URL[] = []
    serveCustomers((url) => urls.push(url), [natasha, removed])
    const { user, currentPath } = renderApp('/customers?search=a')
    await rowOf('Natasha Hams')

    await user.click(screen.getByRole('button', { name: /filter/i }))
    await user.selectOptions(screen.getByLabelText('Status'), 'archived')
    await waitFor(() => expect(urls.at(-1)!.searchParams.get('status')).toBe('archived'))
    expect(urls.at(-1)!.searchParams.get('search')).toBe('a')
    expect(currentPath()).toBe('/customers?search=a&status=archived')
    expect(screen.getByLabelText('1 active')).toBeInTheDocument()

    const row = await rowOf('Old Ana')
    expect(within(row).getByText('Removed')).toHaveClass('ar-badge--muted')
    expect(within(row).getByRole('button', { name: 'Restore Old Ana' })).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Remove Old Ana' })).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Status'), 'active')
    await waitFor(() => expect(currentPath()).toBe('/customers?search=a'))
  })

  it('hides Remove and Restore without the archive permission', async () => {
    asUser()
    serveCustomers(undefined, [natasha, removed])
    renderApp('/customers?status=all')
    const row = await rowOf('Natasha Hams')
    expect(within(row).getByRole('button', { name: 'Edit Natasha Hams' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Restore / })).not.toBeInTheDocument()
  })

  it('restores a removed customer', async () => {
    asUser(manager)
    serveCustomers(undefined, [removed])
    let restored = false
    server.use(
      http.post(api('/customers/14/reactivate/'), () => {
        restored = true
        return HttpResponse.json(makeCustomer({ ...removed, is_active: true }))
      }),
    )
    const { user } = renderApp('/customers?status=archived')
    await user.click(await screen.findByRole('button', { name: 'Restore Old Ana' }))
    const dialog = await screen.findByRole('dialog', { name: 'Restore Customer' })
    await user.click(within(dialog).getByRole('button', { name: 'Restore customer' }))
    expect(await screen.findByText('Old Ana was restored.')).toBeInTheDocument()
    expect(restored).toBe(true)
  })

  it('has no accessibility violations', async () => {
    asUser(manager)
    serveCustomers(undefined, [natasha, removed])
    const { container } = renderApp('/customers?status=all')
    await rowOf('Natasha Hams')
    await expectNoAxeViolations(container)
  })
})
