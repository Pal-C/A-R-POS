import {
  bucketFullLabel,
  bucketLabel,
  chartTitle,
  daysInclusive,
  fittingGrouping,
  defaultPeriod,
  formatPeriodCaption,
  formatPeriodLabel,
  isIsoDate,
  parsePeriod,
  presets,
  validatePeriod,
  writePeriod,
} from './period'

const TODAY = '2026-11-20'

describe('period defaults and URL state', () => {
  it('defaults to this month to date, daily', () => {
    expect(defaultPeriod(TODAY)).toEqual({ from: '2026-11-01', to: '2026-11-20', group: 'day' })
    expect(parsePeriod(new URLSearchParams(), TODAY)).toEqual(defaultPeriod(TODAY))
  })

  it('reads a valid range and grouping, and ignores broken values', () => {
    expect(parsePeriod(new URLSearchParams('from=2026-01-01&to=2026-03-31&group=month'), TODAY)).toEqual({
      from: '2026-01-01',
      to: '2026-03-31',
      group: 'month',
    })
    expect(parsePeriod(new URLSearchParams('from=2026-02-30&to=2026-03-31&group=week'), TODAY)).toEqual(defaultPeriod(TODAY))
    expect(parsePeriod(new URLSearchParams('from=2026-01-01'), TODAY).from).toBe('2026-11-01')
  })

  it('writes only non-default values and keeps other params', () => {
    const base = new URLSearchParams('x=1')
    expect(writePeriod(base, defaultPeriod(TODAY), TODAY).toString()).toBe('x=1')
    expect(writePeriod(base, { from: '2026-11-01', to: '2026-11-20', group: 'year' }, TODAY).toString()).toBe('x=1&group=year')
    expect(writePeriod(base, { from: '2026-10-01', to: '2026-10-31', group: 'day' }, TODAY).toString()).toBe('x=1&from=2026-10-01&to=2026-10-31')
  })

  it('validates calendar dates', () => {
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-1-01')).toBe(false)
    expect(isIsoDate(null)).toBe(false)
  })
})

describe('validatePeriod', () => {
  it('accepts the largest allowed periods', () => {
    expect(daysInclusive('2026-01-01', '2026-04-02')).toBe(92)
    expect(validatePeriod({ from: '2026-01-01', to: '2026-04-02', group: 'day' })).toBeNull()
    expect(validatePeriod({ from: '2022-01-01', to: '2026-12-31', group: 'month' })).toBeNull()
    expect(validatePeriod({ from: '2021-01-01', to: '2026-01-01', group: 'year' })).toBeNull()
  })

  it('matches the API messages', () => {
    expect(validatePeriod({ from: '2026-11-02', to: '2026-11-01', group: 'day' })).toEqual({
      field: 'to',
      message: 'End date must be on or after the start date.',
    })
    expect(validatePeriod({ from: '2021-01-01', to: '2026-01-02', group: 'year' })?.message).toBe('Choose a period of 5 years or less.')
    expect(validatePeriod({ from: '2026-01-01', to: '2026-04-03', group: 'day' })?.message).toBe(
      'Daily view covers up to 92 days. Choose Monthly or Yearly, or a shorter period.',
    )
    expect(validatePeriod({ from: '2021-01-01', to: '2026-01-01', group: 'month' })?.message).toBe(
      'Monthly view covers up to 60 months. Choose Yearly or a shorter period.',
    )
  })
})

describe('fittingGrouping', () => {
  it('keeps the grouping when it fits, else the next coarser one', () => {
    expect(fittingGrouping('2026-11-01', '2026-11-20', 'day')).toBe('day')
    expect(fittingGrouping('2026-01-01', '2026-11-20', 'day')).toBe('month')
    expect(fittingGrouping('2026-11-01', '2026-11-20', 'year')).toBe('year')
    expect(fittingGrouping('2021-01-01', '2026-01-01', 'day')).toBe('year')
  })

  it('rejects dates outside 2000–2099', () => {
    expect(validatePeriod({ from: '1999-12-31', to: '2000-01-02', group: 'day' })?.message).toBe('Choose dates between 2000 and 2099.')
  })
})

describe('presets', () => {
  it('computes quick choices for a given day', () => {
    expect(presets(TODAY)).toEqual([
      { label: 'Today', from: '2026-11-20', to: '2026-11-20' },
      { label: 'Last 7 days', from: '2026-11-14', to: '2026-11-20' },
      { label: 'This month', from: '2026-11-01', to: '2026-11-20' },
      { label: 'Last month', from: '2026-10-01', to: '2026-10-31' },
      { label: 'This year', from: '2026-01-01', to: '2026-11-20' },
    ])
  })

  it('handles January and leap years for Last month', () => {
    expect(presets('2026-01-05')[3]).toEqual({ label: 'Last month', from: '2025-12-01', to: '2025-12-31' })
    expect(presets('2028-03-10')[3]).toEqual({ label: 'Last month', from: '2028-02-01', to: '2028-02-29' })
  })
})

describe('labels', () => {
  it('formats the period button and captions', () => {
    expect(formatPeriodLabel('2026-11-01', '2026-11-20')).toBe('Nov 1 – Nov 20, 2026')
    expect(formatPeriodLabel('2025-12-28', '2026-01-03')).toBe('Dec 28, 2025 – Jan 3, 2026')
    expect(formatPeriodLabel('2026-11-01', '2026-11-01')).toBe('Nov 1, 2026')
    expect(formatPeriodCaption('2026-11-01', '2026-11-20')).toBe('Nov 1 – Nov 20')
    expect(formatPeriodCaption('2025-12-28', '2026-01-03')).toBe('Dec 28, 2025 – Jan 3, 2026')
  })

  it('labels buckets by grouping', () => {
    const week = { from: '2026-11-02', to: '2026-11-08', count: 7 }
    expect(bucketLabel('2026-11-02', 'day', week)).toBe('Mon')
    expect(bucketLabel('2026-11-02', 'day', { ...week, count: 20 })).toBe('Nov 2')
    expect(bucketLabel('2026-11-01', 'month', { from: '2026-01-01', to: '2026-11-20', count: 11 })).toBe('Nov')
    expect(bucketLabel('2026-01-01', 'month', { from: '2025-11-01', to: '2026-02-01', count: 4 })).toBe('Jan 2026')
    expect(bucketLabel('2026-01-01', 'year', week)).toBe('2026')
    expect(bucketFullLabel('2026-11-02', 'day')).toBe('Mon, Nov 2, 2026')
    expect(bucketFullLabel('2026-11-01', 'month')).toBe('November 2026')
    expect(chartTitle('month')).toBe('Sales by Month')
  })
})
