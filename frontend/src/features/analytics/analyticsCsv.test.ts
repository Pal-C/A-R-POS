import { makeAnalyticsReport } from '../../test/fixtures'
import { analyticsCsv, analyticsFileName, csvCell } from './analyticsCsv'

describe('csvCell', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('plain')).toBe('plain')
    expect(csvCell('Grip, white')).toBe('"Grip, white"')
    expect(csvCell('5" grip')).toBe('"5"" grip"')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
    expect(csvCell(-25)).toBe('-25')
  })

  it('neutralises spreadsheet formulas in text', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('-2')).toBe("'-2")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell('  =1+1')).toBe("'  =1+1")
    expect(csvCell('\t-1')).toBe("'\t-1")
  })
})

describe('analyticsCsv', () => {
  const report = makeAnalyticsReport({
    top_products: [{ product_id: 9, name: 'Yonex, BG80', units_sold: 3, revenue: '1350.00' }],
  })
  const csv = analyticsCsv(report)
  const lines = csv.slice(1).trimEnd().split('\r\n')

  it('starts with a BOM and uses CRLF', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.endsWith('\r\n')).toBe(true)
  })

  it('has every section with numeric money values', () => {
    expect(lines).toContain('Period,2026-11-01,2026-11-07')
    expect(lines).toContain('Grouping,Daily')
    expect(lines).toContain('Sales Revenue (PHP),58420')
    expect(lines).toContain('Completed Transactions,142')
    expect(lines).toContain('Est. Gross Profit (PHP),21350')
    expect(lines).toContain('Sales by Day')
    expect(lines).toContain('"Sun, Nov 1, 2026",2026-11-01,3200')
    expect(lines).toContain('1,"Yonex, BG80",3,1350')
    expect(lines).toContain('Direct Costs (PHP),2100')
    expect(lines).toContain('Service revenue (PHP),9800')
  })

  it('names the file after the period', () => {
    expect(analyticsFileName(report)).toBe('ace-rally-report-2026-11-01-to-2026-11-07.csv')
  })
})

describe('analyticsCsv without cost figures', () => {
  it('leaves out gross profit and direct costs', () => {
    const report = makeAnalyticsReport()
    const summary = { ...report.summary }
    delete summary.gross_profit
    const csv = analyticsCsv({ ...report, summary, stringing: { orders: 28, revenue: '9800.00' } })
    expect(csv).not.toContain('Gross Profit')
    expect(csv).not.toContain('Direct Costs')
    expect(csv).toContain('Sales Revenue (PHP),58420')
  })
})
