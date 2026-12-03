// Drawdown/episode detection. main.ts current lines 297-321.
import type { DrawdownResult } from '../types'
import { DB } from '../state/store'
import { getSeries } from './series'

export function computeDrawdown(seriesName: string, rIdxStart: number, rIdxEnd: number): DrawdownResult {
  return computeDrawdownFromSeries(getSeries(seriesName), DB.dates, rIdxStart, rIdxEnd)
}

/** Same peak-to-trough/episode logic as computeDrawdown, parameterized directly on a series +
 *  its matching dates array — lets callers run it on a series that isn't registered in DB/combos/
 *  glides (e.g. a per-vintage Glide simulation slice) without going through getSeries(). */
export function computeDrawdownFromSeries(series: Float64Array, dates: number[], rIdxStart: number, rIdxEnd: number): DrawdownResult {
  let s0 = rIdxStart
  while (s0 <= rIdxEnd && isNaN(series[s0])) s0++
  if (s0 > rIdxEnd) return { rows: [], episodes: [] }
  let peak = series[s0], peakIdx = s0
  const rows: DrawdownResult['rows'] = []
  const episodes: DrawdownResult['episodes'] = []
  let cur: DrawdownResult['episodes'][number] | null = null
  for (let t = s0; t <= rIdxEnd; t++) {
    if (isNaN(series[t])) continue
    if (series[t] >= peak) {
      if (cur && series[t] >= cur.peakVal) { cur.recoveryIdx = t; cur.recoveryDate = dates[t]; episodes.push(cur); cur = null }
      peak = series[t]; peakIdx = t
    }
    const dd = series[t] / peak - 1
    rows.push({ idx: t, date: dates[t], value: series[t], peak, dd })
    if (dd < 0) {
      if (!cur) { cur = { peakIdx, peakVal: peak, peakDate: dates[peakIdx], troughIdx: t, troughVal: series[t], troughDD: dd, troughDate: dates[t], recoveryIdx: null, recoveryDate: null } }
      else if (dd < cur.troughDD) { cur.troughDD = dd; cur.troughVal = series[t]; cur.troughIdx = t; cur.troughDate = dates[t] }
    }
  }
  if (cur) episodes.push(cur)
  return { rows, episodes }
}
