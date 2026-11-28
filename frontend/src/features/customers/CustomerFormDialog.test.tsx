import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expectNoAxeViolations } from '../../test/axe'
import { makeCustomer, makeCustomerRow, page } from '../../test/fixtures'
import { api, asUser } from '../../test/handlers'
import { renderApp } from '../../test/renderApp'
import { server } from '../../test/server'

const mia = makeCustomerRow({ id: 21, full_name: 'Mia Quezon', phone_number: '09972683711', address: 'Brgy. Lahug' })

function serveList(rows = [mia]) {
  let listCalls = 0
  server.use(
    http.get(api('/customers/'), () => {
      listCalls += 1
      return HttpResponse.json(page(rows))
    }),
  )
  return () => listCalls
}

async function openAdd() {
  const app = renderApp('/customers')
  await screen.findByText('Mia Quezon', { selector: 'span' })
  await app.user.click(screen.getByRole('button', { name: /add customer/i }))
  return { ...app, dialog: await screen.findByRole('dialog', { name: 'Add Customer' }) }
}

describe('Add Customer', () => {
  it('shows the fields from the mockup and starts in Customer Name', async () => {
    asUser()
    serveList()
    const { dialog } = await openAdd()
    expect(within(dialog).getByLabelText(/Customer Name/)).toHaveAttribute('placeholder', 'Customer name')
    expect(within(dialog).getByLabelText('Contact #')).toHaveAttribute('placeholder', '09XX XXX XXXX')
    expect(within(dialog).getByLabelText('Address (optional)')).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/Customer Name/)).toHaveFocus()
    expect(within(dialog).getByRole('button', { name: 'Create customer' })).toBeInTheDocument()
  })

  it('creates a customer, warns about a shared number and refreshes the list', async () => {
    asUser()
    const listCalls = serveList()
    let body: unknown
    server.use(
      http.post(api('/customers/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(
          { ...makeCustomer({ id: 30, full_name: 'Kelly Klarks' }), duplicate_phone_customers: [mia] },
          { status: 201 },
        )
      }),
    )
    const { user, dialog } = await openAdd()
    const before = listCalls()
    await user.type(within(dialog).getByLabelText(/Customer Name/), '  Kelly Klarks ')
    await user.type(within(dialog).getByLabelText('Contact #'), '09972683711')
    await user.type(within(dialog).getByLabelText('Address (optional)'), 'IT Park{Enter}')

    expect(await screen.findByText('Kelly Klarks was added. This contact number is also used by Mia Quezon.')).toBeInTheDocument()
    expect(body).toEqual({ full_name: 'Kelly Klarks', phone_number: '09972683711', address: 'IT Park' })
    expect(screen.queryByRole('dialog', { name: 'Add Customer' })).not.toBeInTheDocument()
    await waitFor(() => expect(listCalls()).toBeGreaterThan(before))
  })

  it('blocks a blank name and shows server errors next to the field', async () => {
    asUser()
    serveList()
    let posts = 0
    server.use(
      http.post(api('/customers/'), () => {
        posts += 1
        return HttpResponse.json({ phone_number: ['Use only digits, spaces and + - ( ) in phone numbers.'] }, { status: 400 })
      }),
    )
    const { user, dialog } = await openAdd()
    await user.type(within(dialog).getByLabelText(/Customer Name/), '   ')
    await user.click(within(dialog).getByRole('button', { name: 'Create customer' }))
    expect(await within(dialog).findByText('Enter the customer name.')).toBeInTheDocument()
    expect(posts).toBe(0)

    await user.type(within(dialog).getByLabelText(/Customer Name/), 'Ana')
    await user.type(within(dialog).getByLabelText('Contact #'), 'abc')
    await user.click(within(dialog).getByRole('button', { name: 'Create customer' }))
    expect(await within(dialog).findByText('Use only digits, spaces and + - ( ) in phone numbers.')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Contact #')).toHaveAttribute('aria-invalid', 'true')
    expect(posts).toBe(1)
  })

  it('shows a non-field error as an alert', async () => {
    asUser()
    serveList()
    server.use(http.post(api('/customers/'), () => HttpResponse.json({ detail: 'Nope.' }, { status: 403 })))
    const { user, dialog } = await openAdd()
    await user.type(within(dialog).getByLabelText(/Customer Name/), 'Ana{Enter}')
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/permission|Nope/)
  })

  it('submits once while busy', async () => {
    asUser()
    serveList()
    let posts = 0
    let release!: () => void
    server.use(
      http.post(api('/customers/'), async () => {
        posts += 1
        await new Promise<void>((resolve) => (release = resolve))
        return HttpResponse.json({ ...makeCustomer({ full_name: 'Ana' }), duplicate_phone_customers: [] }, { status: 201 })
      }),
    )
    const { user, dialog } = await openAdd()
    await user.type(within(dialog).getByLabelText(/Customer Name/), 'Ana')
    const create = within(dialog).getByRole('button', { name: /Create customer/ })
    await user.click(create)
    await user.click(create)
    await waitFor(() => expect(posts).toBe(1))
    release()
    expect(await screen.findByText('Ana was added.')).toBeInTheDocument()
    expect(posts).toBe(1)
  })

  it('closes on Cancel and Escape without saving', async () => {
    asUser()
    serveList()
    let posts = 0
    server.use(http.post(api('/customers/'), () => ((posts += 1), HttpResponse.json({}))))
    const { user, dialog } = await openAdd()
    await user.type(within(dialog).getByLabelText(/Customer Name/), 'Ana')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Add Customer' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add customer/i }))
    await screen.findByRole('dialog', { name: 'Add Customer' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Add Customer' })).not.toBeInTheDocument()
    expect(posts).toBe(0)
  })

  it('has no accessibility violations', async () => {
    asUser()
    serveList()
    const { dialog } = await openAdd()
    await expectNoAxeViolations(dialog)
  })
})

describe('Edit Customer', () => {
  async function openEdit() {
    const app = renderApp('/customers')
    await app.user.click(await screen.findByRole('button', { name: 'Edit Mia Quezon' }))
    return { ...app, dialog: await screen.findByRole('dialog', { name: 'Edit Customer' }) }
  }

  it('prefills the customer and sends only changed fields', async () => {
    asUser()
    serveList()
    let body: unknown
    server.use(
      http.patch(api('/customers/21/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ ...makeCustomer({ ...mia, address: 'IT Park' }), duplicate_phone_customers: [] })
      }),
    )
    const { user, dialog } = await openEdit()
    expect(within(dialog).getByLabelText(/Customer Name/)).toHaveValue('Mia Quezon')
    expect(within(dialog).getByLabelText('Contact #')).toHaveValue('09972683711')
    const address = within(dialog).getByLabelText('Address (optional)')
    expect(address).toHaveValue('Brgy. Lahug')

    await user.clear(address)
    await user.type(address, 'IT Park')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Mia Quezon was updated.')).toBeInTheDocument()
    expect(body).toEqual({ address: 'IT Park' })
  })

  it('closes without a request when nothing changed', async () => {
    asUser()
    serveList()
    let patches = 0
    server.use(http.patch(api('/customers/21/'), () => ((patches += 1), HttpResponse.json({}))))
    const { user, dialog } = await openEdit()
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit Customer' })).not.toBeInTheDocument())
    expect(patches).toBe(0)
  })

  it('rejects a cleared name', async () => {
    asUser()
    serveList()
    const { user, dialog } = await openEdit()
    await user.clear(within(dialog).getByLabelText(/Customer Name/))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(await within(dialog).findByText('Enter the customer name.')).toBeInTheDocument()
  })
})
