// Rolling-window return/CAGR computation. main.ts current lines 273-295.
import type { PeriodUnit, RollingWindow } from '../types'
import { DB } from '../state/store'
import { addPeriodMinusDay, cagrYears, findNearestIndex } from './dates'
import { getSeries } from './series'

export const TOL = 6 * 86400000

export function computeRollingWindows(seriesName: string, n: number, unit: PeriodUnit, rIdxStart: number, rIdxEnd: number): RollingWindow[] {
  const series = getSeries(seriesName)
  const dates = DB.dates
  const out: RollingWindow[] = []
  for (let i = rIdxStart; i <= rIdxEnd; i++) {
    if (isNaN(series[i])) continue // index not yet live at this start date
    let j: number
    if (unit === 'days') {
      // Trading-day grid IS the day count for this unit — step by row index directly
      // rather than resolving a calendar-date target, which collapses to i itself for
      // n=1 (see addPeriodMinusDay) and would otherwise produce zero windows.
      j = i + n
      if (j > rIdxEnd) break
    } else {
      const target = addPeriodMinusDay(dates[i], n, unit)
      if (target > dates[rIdxEnd]) break
      j = findNearestIndex(target)
      if (j <= i) continue
      if (Math.abs(dates[j] - target) > TOL) break
      if (dates[j] > dates[rIdxEnd]) break
    }
    if (isNaN(series[j])) continue
    const sv = series[i], ev = series[j]
    const abs = ev / sv - 1
    const yrs = cagrYears(n, unit)
    const cagr = Math.pow(ev / sv, 1 / yrs) - 1
    out.push({ i, j, startTs: dates[i], endTs: dates[j], startVal: sv, endVal: ev, abs, cagr })
  }
  return out
}
