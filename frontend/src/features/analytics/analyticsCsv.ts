import type { AnalyticsReport } from '../../api/reports'
import { bucketFullLabel, chartTitle, GROUPINGS } from './period'

type Cell = string | number

/**
 * Quotes a cell per RFC 4180 and neutralises spreadsheet formulas: product
 * names are staff input, so a leading = + - @ (or tab/CR) gets a ' prefix
 * (research R6). Numbers are written as-is so they stay numeric.
 */
export function csvCell(value: Cell): string {
  if (typeof value === 'number') return String(value)
  // Leading whitespace is checked too: some spreadsheets trim it and then evaluate.
  const safe = /^[\s]*[=+\-@]|^[\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Money strings from the API ("-25.00") are numbers in the file, not text. */
const amount = (money: string): number => Number(money)

/** A row for a cost figure, or none when the server left it out (spec FR-002). */
const optional = (label: string, money: string | undefined): Cell[][] => (money === undefined ? [] : [[label, amount(money)]])

/** The report as CSV text (UTF-8 BOM included so Excel shows ₱ and accents). */
export function analyticsCsv(report: AnalyticsReport): string {
  const groupLabel = GROUPINGS.find((g) => g.value === report.grouping)?.label ?? report.grouping
  const rows: Cell[][] = [
    ['Ace&Rally Reports & Analytics'],
    ['Period', report.date_from, report.date_to],
    ['Grouping', groupLabel],
    [],
    ['Summary'],
    ['Sales Revenue (PHP)', amount(report.summary.sales_revenue)],
    ['Completed Transactions', report.summary.completed_transactions],
    ...optional('Est. Gross Profit (PHP)', report.summary.gross_profit),
    ['Service Revenue (PHP)', amount(report.summary.service_revenue)],
    ['Stringing Orders', report.summary.service_orders],
    [],
    [chartTitle(report.grouping)],
    ['Period', 'Start date', 'Sales (PHP)'],
    ...report.buckets.map((b) => [bucketFullLabel(b.start, report.grouping), b.start, amount(b.amount)]),
    [],
    ['Best-Selling Products'],
    ['Rank', 'Product', 'Units sold', 'Revenue (PHP)'],
    ...report.top_products.map((p, i) => [i + 1, p.name, p.units_sold, amount(p.revenue)]),
    [],
    ['Stringing Performance'],
    ['Stringing Orders', report.stringing.orders],
    ['Service Revenue (PHP)', amount(report.stringing.revenue)],
    ...optional('Direct Costs (PHP)', report.stringing.direct_cost),
    [],
    ['Revenue Mix'],
    ['Product sales (PHP)', amount(report.revenue_mix.product_sales)],
    ['Service revenue (PHP)', amount(report.revenue_mix.service_revenue)],
  ]
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export function analyticsFileName(report: Pick<AnalyticsReport, 'date_from' | 'date_to'>): string {
  return `ace-rally-report-${report.date_from}-to-${report.date_to}.csv`
}

/** Saves text as a file through a temporary object URL. */
export function downloadText(text: string, fileName: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Some browsers start the download after this task; revoke once it has begun.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
