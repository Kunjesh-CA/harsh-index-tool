// Series lookup and combo-index construction. main.ts current lines 123-124,
// 260-290, 942-958.
import type { ComboConfig } from '../types'
import { DB, INDEX_NAMES, combos, state } from '../state/store'
import { periodYears } from './dates'

export function allSeriesNames(): string[] { return INDEX_NAMES.concat(Object.keys(combos)) }

export function getSeries(name: string): Float64Array {
  return combos[name] ? combos[name].series : DB.cols[name]
}

export function seriesValidBounds(name: string): { first: number, last: number } {
  const s = getSeries(name)
  let first = -1, last = -1
  for (let i = 0; i < s.length; i++) { if (!isNaN(s[i])) { first = i; break } }
  for (let i = s.length - 1; i >= 0; i--) { if (!isNaN(s[i])) { last = i; break } }
  return { first, last }
}

/* ---------- Combination index construction ---------- */
export function buildComboSeries(weights: ComboConfig): Float64Array {
  const n = DB.dates.length
  const val = new Float64Array(n).fill(NaN)
  const names = Object.keys(weights)
  let k0 = -1
  outer: for (let t = 0; t < n; t++) {
    for (const nm of names) { if (isNaN(DB.cols[nm][t])) continue outer }
    k0 = t; break
  }
  if (k0 === -1) return val // components never all overlap
  val[k0] = 1000
  for (let t = k0 + 1; t < n; t++) {
    let wret = 0
    for (const nm of names) {
      const s = DB.cols[nm]
      const r = (isNaN(s[t]) || isNaN(s[t - 1])) ? 0 : s[t] / s[t - 1] - 1 // treat data gaps as flat for that index that day
      wret += weights[nm] * r
    }
    val[t] = val[t - 1] * (1 + wret)
  }
  return val
}

export function longestPeriodMs(): number {
  let maxYrs = 0
  Object.values(state.periods).forEach(list => list.forEach(p => { maxYrs = Math.max(maxYrs, periodYears(p.n, p.unit)) }))
  return maxYrs
}

/* ---------- FD-rate-from-index option (Step 6) ---------- */
export function computeIndexCagrOverRange(name: string, fromIdx: number, toIdx: number) {
  const s = getSeries(name)
  let i = fromIdx; while (i <= toIdx && isNaN(s[i])) i++
  let j = toIdx; while (j >= fromIdx && isNaN(s[j])) j--
  if (i >= j) return null
  const yrs = (DB.dates[j] - DB.dates[i]) / (365.25 * 86400000)
  if (yrs <= 0) return null
  const cagr = Math.pow(s[j] / s[i], 1 / yrs) - 1
  return { cagr, fromIdx: i, toIdx: j, clamped: (i !== fromIdx || j !== toIdx) }
}

/** A default comparator for a dropdown: `preferredName` if loaded (and not `exclude`), else
 *  the first name containing it, else the first other loaded index. */
export function pickDefaultComparator(preferredName: string, exclude: string | null): string {
  if (INDEX_NAMES.includes(preferredName) && preferredName !== exclude) return preferredName
  const fuzzy = INDEX_NAMES.find(n => n.toLowerCase().includes(preferredName.toLowerCase()) && n !== exclude)
  if (fuzzy) return fuzzy
  return INDEX_NAMES.find(n => n !== exclude) || INDEX_NAMES[0]
}
