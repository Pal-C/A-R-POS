import { render, screen, within } from '@testing-library/react'
import { expectNoAxeViolations } from '../../test/axe'
import { makeAnalyticsReport } from '../../test/fixtures'
import { BarChart } from './BarChart'
import { compactMoney, highestIndex } from './chartMath'

const week = makeAnalyticsReport().buckets

describe('BarChart', () => {
  it('labels each bar and marks the highest one', async () => {
    const { container } = render(<BarChart title="Sales by Day" buckets={week} group="day" from="2026-11-01" to="2026-11-07" />)

    const items = container.querySelectorAll('.ar-bars__item')
    expect(items).toHaveLength(7)
    expect(items[0]).toHaveTextContent('₱3,200Sun')
    expect(items[5]).toHaveClass('ar-bars__item--highest')
    expect(items[5]).toHaveAttribute('title', 'Fri, Nov 6, 2026: ₱7,900.00')
    expect((items[5]!.querySelector('.ar-bars__bar') as HTMLElement).style.height).toBe('100%')

    const table = screen.getByRole('table', { name: 'Sales by Day' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(8)
    expect(rows[6]).toHaveTextContent('Fri, Nov 6, 2026₱7,900.00 (highest)')
    await expectNoAxeViolations(container)
  })

  it('abbreviates value labels for many bars and thins axis labels', () => {
    const month = Array.from({ length: 30 }, (_, i) => ({ start: `2026-11-${String(i + 1).padStart(2, '0')}`, amount: '12500.00' }))
    const { container } = render(<BarChart title="Sales by Day" buckets={month} group="day" from="2026-11-01" to="2026-11-30" />)

    const items = container.querySelectorAll('.ar-bars__item')
    expect(items[0]).toHaveTextContent('₱12.5kNov 1')
    expect(items[1]!.querySelector('.ar-bars__label')).toHaveTextContent('')
    expect(items[2]!.querySelector('.ar-bars__label')).toHaveTextContent('Nov 3')
  })

  it('draws no bar for zero or negative amounts', () => {
    const { container } = render(
      <BarChart
        title="t"
        buckets={[
          { start: '2026-11-01', amount: '0.00' },
          { start: '2026-11-02', amount: '-25.00' },
          { start: '2026-11-03', amount: '100.00' },
        ]}
        group="day"
        from="2026-11-01"
        to="2026-11-03"
      />,
    )
    const heights = [...container.querySelectorAll<HTMLElement>('.ar-bars__bar')].map((bar) => bar.style.height)
    expect(heights).toEqual(['0%', '0%', '100%'])
  })
})

describe('chart helpers', () => {
  it('picks the latest of equal highest bars, or none', () => {
    expect(highestIndex([1, 5, 5, 2])).toBe(2)
    expect(highestIndex([0, 0])).toBe(-1)
    expect(highestIndex([-5, 0])).toBe(-1)
  })

  it('shortens large amounts', () => {
    expect(compactMoney(950)).toBe('₱950')
    expect(compactMoney(7900)).toBe('₱7.9k')
    expect(compactMoney(12000)).toBe('₱12k')
    expect(compactMoney(250000)).toBe('₱250k')
    expect(compactMoney(1_250_000)).toBe('₱1.3M')
    expect(compactMoney(-2500)).toBe('-₱2.5k')
  })
})
