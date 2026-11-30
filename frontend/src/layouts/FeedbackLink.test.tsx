import { screen } from '@testing-library/react'
import { asUser, staffUser } from '../test/handlers'
import { renderApp } from '../test/renderApp'

describe('FeedbackLink', () => {
  it('opens the configured feedback form in a new tab', async () => {
    asUser({ ...staffUser, feedback_url: 'https://forms.gle/demo' })
    renderApp('/')
    const link = await screen.findByRole('link', { name: 'Give feedback' })
    expect(link).toHaveAttribute('href', 'https://forms.gle/demo')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('is hidden when no feedback form is configured', async () => {
    asUser()
    renderApp('/')
    await screen.findByRole('button', { name: /Maria Santos/ })
    expect(screen.queryByRole('link', { name: 'Give feedback' })).not.toBeInTheDocument()
  })
})
