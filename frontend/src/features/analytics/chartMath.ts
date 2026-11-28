import { formatMoney } from '../../lib/format'

export function compactMoney(value: number): string {
  const abs = Math.abs(value)
  if (abs < 1000) return formatMoney(value, { decimals: 0 })
  const [divisor, suffix] = abs >= 1_000_000 ? [1_000_000, 'M'] : [1000, 'k']
  const short = (abs / divisor).toFixed(abs / divisor >= 100 ? 0 : 1).replace(/\.0$/, '')
  return `${value < 0 ? '-' : ''}₱${short}${suffix}`
}

/** Index of the highest bar; on a tie, the latest (FR-012). -1 when nothing is above zero. */
export function highestIndex(amounts: number[]): number {
  let best = -1
  amounts.forEach((amount, i) => {
    if (amount > 0 && (best === -1 || amount >= amounts[best]!)) best = i
  })
  return best
}

/** Share of `part` in `total` as a percentage; 0 when there is nothing to split. */
export function share(part: number, total: number): number {
  return total > 0 ? Math.min(Math.max((part / total) * 100, 0), 100) : 0
}
