import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expectNoAxeViolations } from '../../test/axe'
import { makeCustomer, makeCustomerRow, page } from '../../test/fixtures'
import { api, asUser, staffUser } from '../../test/handlers'
import { renderApp } from '../../test/renderApp'
import { server } from '../../test/server'

const manager = { ...staffUser, permissions: ['customers.archive_customer', 'customers.delete_customer'] }
const natasha = makeCustomerRow({ id: 12, full_name: 'Natasha Hams', sales_count: 5 })

async function openRemove() {
  asUser(manager)
  let listCalls = 0
  server.use(
    http.get(api('/customers/'), () => {
      listCalls += 1
      return HttpResponse.json(page([natasha]))
    }),
  )
  const app = renderApp('/customers')
  await app.user.click(await screen.findByRole('button', { name: 'Remove Natasha Hams' }))
  const dialog = await screen.findByRole('dialog', { name: 'Remove Customer' })
  return { ...app, dialog, listCalls: () => listCalls }
}

describe('Remove Customer', () => {
  it('names the customer and needs a reason and the confirmation tick', async () => {
    const { user, dialog } = await openRemove()
    expect(dialog).toHaveTextContent('Removing Natasha Hams.')
    const remove = within(dialog).getByRole('button', { name: 'Remove customer' })
    const reason = within(dialog).getByLabelText(/Reason for removal/)
    expect(reason).toHaveAttribute('placeholder', 'Required: e.g. duplicate record')
    expect(remove).toBeDisabled()

    await user.type(reason, '   ')
    await user.click(within(dialog).getByLabelText('Are you sure? Customers with no sales or orders are deleted permanently; others are hidden and can be restored.'))
    expect(remove).toBeDisabled()
    await user.type(reason, 'Duplicate')
    expect(remove).toBeEnabled()
    await user.click(within(dialog).getByRole('checkbox'))
    expect(remove).toBeDisabled()
  })

  it.each([
    ['ARCHIVED', { outcome: 'ARCHIVED', customer: makeCustomer({ ...natasha, is_active: false }) }, 'Natasha Hams was removed. Their sales and orders were kept'],
    ['DELETED', { outcome: 'DELETED', customer: null }, 'Natasha Hams was permanently deleted.'],
  ])('sends the trimmed reason and reports %s', async (_, response, message) => {
    let body: unknown
    server.use(
      http.post(api('/customers/12/remove/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(response)
      }),
    )
    const { user, dialog, listCalls } = await openRemove()
    const before = listCalls()
    await user.type(within(dialog).getByLabelText(/Reason for removal/), '  Duplicate record  ')
    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(within(dialog).getByRole('button', { name: 'Remove customer' }))

    expect(await screen.findByText(new RegExp(message))).toBeInTheDocument()
    expect(body).toEqual({ reason: 'Duplicate record' })
    expect(screen.queryByRole('dialog', { name: 'Remove Customer' })).not.toBeInTheDocument()
    await waitFor(() => expect(listCalls()).toBeGreaterThan(before))
  })

  it('shows the server message and refreshes the list', async () => {
    server.use(http.post(api('/customers/12/remove/'), () => HttpResponse.json(['This customer is already removed.'], { status: 400 })))
    const { user, dialog, listCalls } = await openRemove()
    const before = listCalls()
    await user.type(within(dialog).getByLabelText(/Reason for removal/), 'Again')
    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(within(dialog).getByRole('button', { name: 'Remove customer' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This customer is already removed.')
    await waitFor(() => expect(listCalls()).toBeGreaterThan(before))
  })

  it('has no accessibility violations', async () => {
    const { dialog } = await openRemove()
    await expectNoAxeViolations(dialog)
  })
})
