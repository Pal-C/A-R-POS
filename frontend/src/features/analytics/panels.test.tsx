import { render, screen } from '@testing-library/react'
import { expectNoAxeViolations } from '../../test/axe'
import { makeAnalyticsReport } from '../../test/fixtures'
import { BestSellers } from './BestSellers'
import { share } from './chartMath'
import { RevenueMix } from './RevenueMix'
import { StringingPerformance } from './StringingPerformance'

describe('BestSellers', () => {
  it('ranks products with units and revenue', async () => {
    const { container } = render(<BestSellers products={makeAnalyticsReport().top_products} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('Rank 1: BG66 Ultimax64 sold₱28,800')
    expect(items[3]).toHaveTextContent('Rank 4: Nanoflare 7009 sold₱88,200')
    expect(container.querySelector('.ar-ranking__rank--first')).toHaveTextContent('1')
    await expectNoAxeViolations(container)
  })

  it('shows an empty message', () => {
    render(<BestSellers products={[]} />)
    expect(screen.getByText('No sales in this period')).toBeInTheDocument()
  })
})

describe('StringingPerformance', () => {
  it('shows orders, revenue and direct costs', () => {
    render(<StringingPerformance stringing={{ orders: 28, revenue: '9800.00', direct_cost: '2100.00' }} />)
    expect(screen.getByText('Stringing Orders').closest('div')).toHaveTextContent('28')
    expect(screen.getByText('Service Revenue').closest('div')).toHaveTextContent('₱9,800Incl. store-string discounts')
    expect(screen.getByText('Direct Costs').closest('div')).toHaveTextContent('₱2,100Recorded materials')
    expect(screen.queryByText('No stringing orders in this period')).not.toBeInTheDocument()
  })

  it('says when there are no orders', () => {
    render(<StringingPerformance stringing={{ orders: 0, revenue: '0.00', direct_cost: '0.00' }} />)
    expect(screen.getByText('No stringing orders in this period')).toBeInTheDocument()
  })
})

describe('RevenueMix', () => {
  it('splits the bar and lists both amounts with shares', async () => {
    const { container } = render(<RevenueMix mix={{ product_sales: '46250.00', service_revenue: '9800.00' }} />)
    const segments = container.querySelectorAll<HTMLElement>('.ar-mix__segment')
    expect(segments[0]!.style.width).toMatch(/^82\.5/)
    expect(segments[1]!.style.width).toMatch(/^17\.4/)
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Product sales 83%₱46,250')
    expect(items[1]).toHaveTextContent('Service revenue 17%₱9,800')
    await expectNoAxeViolations(container)
  })

  it('shows an empty bar when both are zero', () => {
    const { container } = render(<RevenueMix mix={{ product_sales: '0.00', service_revenue: '0.00' }} />)
    expect(container.querySelectorAll('.ar-mix__segment')).toHaveLength(0)
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Product sales₱0')
  })

  it('never divides by zero', () => {
    expect(share(5, 0)).toBe(0)
    expect(share(-5, 10)).toBe(0)
  })
})

describe('cost figures without the cost permission', () => {
  it('leaves Direct Costs out of Stringing Performance', () => {
    render(<StringingPerformance stringing={{ orders: 3, revenue: '1200.00' }} />)
    expect(screen.queryByText('Direct Costs')).not.toBeInTheDocument()
    expect(screen.getByText('Service Revenue')).toBeInTheDocument()
  })
})
