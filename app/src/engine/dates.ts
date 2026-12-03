// Pure date/period utilities — no DOM, no app state beyond the DB default
// parameter in findNearestIndex. main.ts current lines 114-137, 277-304.
import type { PeriodUnit } from '../types'
import { DB } from '../state/store'

export function fmtDate(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
export function isoDate(ts: number): string { return new Date(ts).toISOString().slice(0, 10) }
export function fmtDateShort(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'UTC' }).replace(/ /g, '-')
}
export function calendarDiffYMD(fromTs: number, toTs: number): { years: number, months: number, days: number } {
  const from = new Date(fromTs), to = new Date(toTs)
  let y = to.getUTCFullYear() - from.getUTCFullYear()
  let m = to.getUTCMonth() - from.getUTCMonth()
  let d = to.getUTCDate() - from.getUTCDate()
  if (d < 0) { m -= 1; const prevMonthLastDay = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 0)).getUTCDate(); d += prevMonthLastDay }
  if (m < 0) { y -= 1; m += 12 }
  return { years: y, months: m, days: d }
}
export function fmtYMD(fromTs: number, toTs: number): string {
  const { years, months, days } = calendarDiffYMD(fromTs, toTs)
  const parts: string[] = []
  if (years) parts.push(years + 'y')
  if (months) parts.push(months + 'm')
  if (days || parts.length === 0) parts.push(days + 'd')
  return parts.join(' ')
}

export function addPeriod(ts: number, n: number, unit: PeriodUnit): number {
  const d = new Date(ts)
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate()
  if (unit === 'years') return Date.UTC(y + n, m, day)
  if (unit === 'months') return Date.UTC(y, m + n, day)
  return Date.UTC(y, m, day + n) // days
}
export function addPeriodMinusDay(ts: number, n: number, unit: PeriodUnit): number { return addPeriod(ts, n, unit) - 86400000 }
export function periodYears(n: number, unit: PeriodUnit): number { return unit === 'years' ? n : (unit === 'months' ? n / 12 : n / 365.25) }
/** Same as periodYears, except 'days' periods always resolve to exactly 1 — used only
 *  by the CAGR-annualization formula (Math.pow(ev/sv, 1/yrs)-1) so a days-unit
 *  window's "CAGR" degenerates to its raw Absolute return (ev/sv-1), instead of
 *  compounding a single short window's noise across a full year. periodYears itself
 *  is untouched and keeps returning the true fractional-year value everywhere else
 *  (period sorting/labeling), since those uses are legitimate for days too. */
export function cagrYears(n: number, unit: PeriodUnit): number { return unit === 'days' ? 1 : periodYears(n, unit) }
export function periodLabel(n: number, unit: PeriodUnit): string {
  return `${n} ${unit === 'years' ? (n == 1 ? 'Year' : 'Years') : unit === 'months' ? (n == 1 ? 'Month' : 'Months') : (n == 1 ? 'Day' : 'Days')}`
}
// Default rolling-return periods pre-selected whenever an index is newly added, so most people
// don't have to add 1/5/10Y by hand every time — still fully removable per-index via the chip ✕.
export function defaultPeriods() { return [{ n: 1, unit: 'years' as const }, { n: 3, unit: 'years' as const }, { n: 5, unit: 'years' as const }, { n: 10, unit: 'years' as const }] }

/** The calendar month-end of ts's own month — e.g. 26-Apr -> 30-Apr, 31-Mar -> 31-Mar itself.
 *  Used by the Tracking Error tab to anchor its 24-month window to the dataset's own last date
 *  rather than today's real-world clock: the month containing the last available date is treated
 *  as the window's final month (even if its data doesn't reach that month's literal last day),
 *  not discarded in favor of the previous, fully-completed month. */
export function monthEndOf(ts: number): number {
  const d = new Date(ts)
  const y = d.getUTCFullYear(), m = d.getUTCMonth()
  return Date.UTC(y, m + 1, 0)
}

export function findNearestIndex(ts: number, dates?: number[]): number {
  dates = dates || DB.dates
  let lo = 0, hi = dates.length - 1
  if (ts <= dates[0]) return 0
  if (ts >= dates[hi]) return hi
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (dates[mid] === ts) return mid
    if (dates[mid] < ts) lo = mid + 1; else hi = mid
  }
  const dAfter = Math.abs(dates[lo] - ts)
  const dBefore = lo > 0 ? Math.abs(dates[lo - 1] - ts) : Infinity
  return dBefore <= dAfter ? lo - 1 : lo
}
