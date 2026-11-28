import type { Grouping } from '../../api/reports'

/** The selected report period (specs/009-analytics/data-model.md "Frontend period state"). */
export interface Period {
  from: string
  to: string
  group: Grouping
}

export const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: 'day', label: 'Daily' },
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
]

/** Same limits and messages as the API (contracts/analytics-api.md). */
export const MAX_RANGE_DAYS = 1827
export const MAX_DAY_BUCKETS = 92
export const MAX_MONTH_BUCKETS = 60

export const EARLIEST_DATE = '2000-01-01'
export const LATEST_DATE = '2099-12-31'

export interface PeriodError {
  field: 'to' | 'group'
  message: string
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

interface Ymd {
  y: number
  m: number
  d: number
}

function parts(value: string): Ymd {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  return { y, m, d }
}

const pad = (n: number) => String(n).padStart(2, '0')
const toIso = ({ y, m, d }: Ymd) => `${y}-${pad(m)}-${pad(d)}`

/** A valid calendar date "YYYY-MM-DD". */
export function isIsoDate(value: string | null): value is string {
  if (!value || !DATE_RE.test(value)) return false
  const { y, m, d } = parts(value)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

function utc(value: string): number {
  const { y, m, d } = parts(value)
  return Date.UTC(y, m - 1, d)
}

function fromUtc(ms: number): string {
  const date = new Date(ms)
  return toIso({ y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() })
}

export function addDays(value: string, days: number): string {
  return fromUtc(utc(value) + days * 86_400_000)
}

/** Inclusive number of days from `from` to `to`. */
export function daysInclusive(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / 86_400_000) + 1
}

export function monthsTouched(from: string, to: string): number {
  const a = parts(from)
  const b = parts(to)
  return (b.y - a.y) * 12 + b.m - a.m + 1
}

function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function defaultPeriod(today: string): Period {
  const { y, m } = parts(today)
  return { from: toIso({ y, m, d: 1 }), to: today, group: 'day' }
}

/** Reads `from`, `to` and `group` from the URL, falling back to the defaults. */
export function parsePeriod(params: URLSearchParams, today: string): Period {
  const fallback = defaultPeriod(today)
  const from = params.get('from')
  const to = params.get('to')
  const group = params.get('group')
  const hasRange = isIsoDate(from) && isIsoDate(to)
  return {
    from: hasRange ? from : fallback.from,
    to: hasRange ? to : fallback.to,
    group: group === 'month' || group === 'year' ? group : 'day',
  }
}

/** Writes a period into URL params, leaving out default values (FR-006). */
export function writePeriod(params: URLSearchParams, period: Period, today: string): URLSearchParams {
  const next = new URLSearchParams(params)
  const fallback = defaultPeriod(today)
  const isDefaultRange = period.from === fallback.from && period.to === fallback.to
  for (const [key, value, isDefault] of [
    ['from', period.from, isDefaultRange],
    ['to', period.to, isDefaultRange],
    ['group', period.group, period.group === 'day'],
  ] as const) {
    if (isDefault) next.delete(key)
    else next.set(key, value)
  }
  return next
}

/** The API's period rules (FR-007), checked before sending. */
export function validatePeriod({ from, to, group }: Period): PeriodError | null {
  if (from < EARLIEST_DATE || to > LATEST_DATE) return { field: 'to', message: 'Choose dates between 2000 and 2099.' }
  if (from > to) return { field: 'to', message: 'End date must be on or after the start date.' }
  const days = daysInclusive(from, to)
  if (days > MAX_RANGE_DAYS) return { field: 'to', message: 'Choose a period of 5 years or less.' }
  if (group === 'day' && days > MAX_DAY_BUCKETS) {
    return { field: 'group', message: 'Daily view covers up to 92 days. Choose Monthly or Yearly, or a shorter period.' }
  }
  if (group === 'month' && monthsTouched(from, to) > MAX_MONTH_BUCKETS) {
    return { field: 'group', message: 'Monthly view covers up to 60 months. Choose Yearly or a shorter period.' }
  }
  return null
}

/**
 * The finest grouping that fits the range, starting from `preferred`: a
 * year-long preset picked while Daily is active switches to Monthly instead
 * of showing the 92-day message.
 */
export function fittingGrouping(from: string, to: string, preferred: Grouping): Grouping {
  const order: Grouping[] = ['day', 'month', 'year']
  const fits = order.slice(order.indexOf(preferred)).find((group) => validatePeriod({ from, to, group })?.field !== 'group')
  return fits ?? 'year'
}

export interface PeriodPreset {
  label: string
  from: string
  to: string
}

/** Quick choices in the date-range picker (FR-004). */
export function presets(today: string): PeriodPreset[] {
  const { y, m } = parts(today)
  const lastMonth = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }
  return [
    { label: 'Today', from: today, to: today },
    { label: 'Last 7 days', from: addDays(today, -6), to: today },
    { label: 'This month', from: toIso({ y, m, d: 1 }), to: today },
    {
      label: 'Last month',
      from: toIso({ ...lastMonth, d: 1 }),
      to: toIso({ ...lastMonth, d: lastDayOfMonth(lastMonth.y, lastMonth.m) }),
    },
    { label: 'This year', from: toIso({ y, m: 1, d: 1 }), to: today },
  ]
}

const shortDate = ({ m, d }: Ymd) => `${MONTHS[m - 1]} ${d}`

/** "Nov 1 – Nov 20, 2026"; "Dec 28, 2025 – Jan 3, 2026"; "Nov 1, 2026". */
export function formatPeriodLabel(from: string, to: string): string {
  const a = parts(from)
  const b = parts(to)
  if (from === to) return `${shortDate(a)}, ${a.y}`
  if (a.y === b.y) return `${shortDate(a)} – ${shortDate(b)}, ${b.y}`
  return `${shortDate(a)}, ${a.y} – ${shortDate(b)}, ${b.y}`
}

/** "Nov 1 – Nov 20" for captions; the year appears only when the period spans years. */
export function formatPeriodCaption(from: string, to: string): string {
  const a = parts(from)
  const b = parts(to)
  if (a.y !== b.y) return formatPeriodLabel(from, to)
  return from === to ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`
}

export function chartTitle(group: Grouping): string {
  return { day: 'Sales by Day', month: 'Sales by Month', year: 'Sales by Year' }[group]
}

function weekday(value: string): string {
  return WEEKDAYS[new Date(utc(value)).getUTCDay()]!
}

/**
 * Short axis label for a bucket. Up to a week of days shows weekdays ("Mon"),
 * as in the reference; longer ranges show "Nov 3". Months show "Nov", with the
 * year when the period spans years.
 */
export function bucketLabel(start: string, group: Grouping, period: { from: string; to: string; count: number }): string {
  const p = parts(start)
  if (group === 'year') return String(p.y)
  if (group === 'month') {
    return parts(period.from).y === parts(period.to).y ? MONTHS[p.m - 1]! : `${MONTHS[p.m - 1]} ${p.y}`
  }
  return period.count <= 7 ? weekday(start) : shortDate(p)
}

/** Full label for tooltips, the table view and the export ("Mon, Nov 3, 2026"). */
export function bucketFullLabel(start: string, group: Grouping): string {
  const p = parts(start)
  if (group === 'year') return String(p.y)
  if (group === 'month') return `${LONG_MONTHS[p.m - 1]} ${p.y}`
  return `${weekday(start)}, ${shortDate(p)}, ${p.y}`
}
