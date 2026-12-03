// Stats layer: summary stats, downside deviation, and the full per-index/
// period analysis suite (Sortino vs comparator, Sharpe-vs-FD, stress sample).
// main.ts current lines 323-418.
import type { AnalysisEntry, ResultEntry, RollingWindow, NegRow, PeriodUnit } from '../types'
import { state } from '../state/store'
import { getSeries, allSeriesNames } from './series'
import { cagrYears, periodLabel } from './dates'

export interface StatSummary {
  count: number
  mean: number
  median: number
  min: number
  max: number
  std: number
}

export function statSummary(arr: number[]): StatSummary | null {
  if (!arr.length) return null
  const s = [...arr].sort((a, b) => a - b)
  const sum = arr.reduce((a, b) => a + b, 0), mean = sum / arr.length
  const variance = arr.reduce((a, b) => a + (b - mean) * (b - mean), 0) / arr.length
  return { count: arr.length, mean, median: s[Math.floor(s.length / 2)], min: s[0], max: s[s.length - 1], std: Math.sqrt(variance) }
}
export function meanOf(arr: number[]): number { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : NaN }
export function downsideDeviation(arr: number[], mar: number): number {
  if (!arr.length) return NaN
  const sq = arr.map(r => Math.min(0, r - mar) ** 2)
  return Math.sqrt(meanOf(sq))
}

/** Pearson correlation coefficient between two equal-length arrays — matches Excel's CORREL().
 *  Uses population covariance/std (consistent with statSummary()'s population-std convention
 *  elsewhere in this file). Returns NaN if the arrays are empty, mismatched in length, or either
 *  has zero variance (denominator would be 0). */
export function pearsonCorrelation(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return NaN
  const meanA = meanOf(a), meanB = meanOf(b)
  let cov = 0, varA = 0, varB = 0
  for (let i = 0; i < a.length; i++) {
    const da = a[i] - meanA, db = b[i] - meanB
    cov += da * db; varA += da * da; varB += db * db
  }
  if (varA === 0 || varB === 0) return NaN
  return cov / Math.sqrt(varA * varB)
}

/** Classical annualized daily-return std deviation of `name` over [fromIdx, toIdx] (Setup Step
 *  3's selected date range) — the standard textbook volatility measure, √252 x the population
 *  std dev of day-over-day returns (same population-std convention as statSummary(), and
 *  deliberately independent of any rolling period — same value in every period-group row for a
 *  given index). Returns NaN (not a throw) if `name` isn't a real index/combo (e.g. a Glide
 *  vintage-cohort row's name, per allSeriesNames()'s own real-index/combo-only contract — the
 *  Glide vs Index tab reuses this same computeAnalysisStats() pipeline) or the range is invalid. */
export function classicalAnnualizedStdDev(name: string, fromIdx: number | null, toIdx: number | null): number {
  if (!allSeriesNames().includes(name)) return NaN
  if (fromIdx == null || toIdx == null || toIdx <= fromIdx) return NaN
  const s = getSeries(name)
  const rets: number[] = []
  for (let i = fromIdx + 1; i <= toIdx; i++) {
    const a = s[i - 1], b = s[i]
    if (isNaN(a) || isNaN(b) || a === 0) continue
    rets.push(b / a - 1)
  }
  const stats = statSummary(rets)
  return stats ? stats.std * Math.sqrt(252) : NaN
}

/** Builds a full ResultEntry (comparator/negative-comparator/FD windows, diffs, analysis) from a
 *  `windows: RollingWindow[]` array for one name+period — shared by the ordinary per-index loop
 *  and the Glide vintage-cohort loop in computeAllResults() (app-shell.ts), which only differ in
 *  how `windows` itself gets computed (computeRollingWindows vs glideVintageWindowsForPeriod).
 *  Extracted verbatim from what was previously inlined there — behavior is unchanged. */
export function buildResultEntry(name: string, n: number, unit: PeriodUnit, windows: RollingWindow[]): ResultEntry {
  const compSeries = getSeries(state.compIndex!) // always set by the time computeAllResults() runs, same assumption the pre-extraction inline code made
  const compWindows = windows.map(w => {
    const sv = compSeries[w.i], ev = compSeries[w.j]
    const abs = ev / sv - 1, yrs = cagrYears(n, unit), cagr = Math.pow(ev / sv, 1 / yrs) - 1
    return { abs, cagr }
  })
  const negSeries = getSeries(state.negIndex!)
  const negWindowsAll = windows.map(w => {
    const sv = negSeries[w.i], ev = negSeries[w.j]
    const abs = ev / sv - 1, yrs = cagrYears(n, unit), cagr = Math.pow(ev / sv, 1 / yrs) - 1
    return { abs, cagr }
  })
  const fdWindowsAll = state.fdIndexName ? (() => {
    const fdSeries = getSeries(state.fdIndexName)
    return windows.map(w => {
      const sv = fdSeries[w.i], ev = fdSeries[w.j]
      if (isNaN(sv) || isNaN(ev)) return { abs: NaN, cagr: NaN }
      const yrs = cagrYears(n, unit), cagr = Math.pow(ev / sv, 1 / yrs) - 1
      return { abs: ev / sv - 1, cagr }
    })
  })() : null
  const negRows: NegRow[] = windows.map(w => {
    if (w.abs >= 0) return null
    const sv = negSeries[w.i], ev = negSeries[w.j]
    const abs = ev / sv - 1, yrs = cagrYears(n, unit), cagr = Math.pow(ev / sv, 1 / yrs) - 1
    return { window: w, negComp: { abs, cagr }, diffAbs: w.abs - abs, diffCagr: w.cagr - cagr }
  }).filter((r): r is NegRow => r !== null)

  const entry: Omit<ResultEntry, 'analysis'> = {
    name, n, unit, label: periodLabel(n, unit),
    windows, compWindows, negWindowsAll, fdWindowsAll,
    diffAbs: windows.map((w, idx) => w.abs - compWindows[idx].abs),
    diffCagr: windows.map((w, idx) => w.cagr - compWindows[idx].cagr),
    negRows,
  }
  return { ...entry, analysis: computeAnalysisStats(entry) }
}

/* ---------- Full analysis suite per index/period combo ---------- */
export function computeAnalysisStats(entry: Omit<ResultEntry, 'analysis'>): AnalysisEntry {
  const cagrArr = entry.windows.map(w => w.cagr)
  const absArr = entry.windows.map(w => w.abs)
  const compCagrArr = entry.compWindows.map(c => c.cagr)
  const cagrStats = statSummary(cagrArr)
  const absStats = statSummary(absArr)
  const nW = entry.windows.length
  // FD rate for THIS entry: if Step 6 used an index, average that index's OWN rolling CAGR at
  // THIS entry's period (same period-matched-average pattern as the Step 4 comparator) — not a
  // single whole-range number. If Step 6 was typed manually, it's the same fixed value for every entry.
  let fd = state.fdRate
  if (state.fdIndexName && entry.fdWindowsAll) {
    const validFdCagr = entry.fdWindowsAll.map(w => w.cagr).filter(v => !isNaN(v))
    fd = validFdCagr.length ? meanOf(validFdCagr) : state.fdRate
  }
  const exp = state.expRate

  // Best/worst window on an ABSOLUTE-return basis, with the date each occurred
  let bestW: RollingWindow | null = null
  let worstW: RollingWindow | null = null
  for (const w of entry.windows) {
    if (!bestW || w.abs > bestW.abs) bestW = w
    if (!worstW || w.abs < worstW.abs) worstW = w
  }

  const riskAdjReturn = cagrStats ? (cagrStats.mean - fd) / cagrStats.std : NaN

  // Downside deviation & Sortino vs comparative: each window's index return, less the
  // AVERAGE comparative return across the whole period (a fixed target/MAR) — not the
  // comparative's own return in that same specific window.
  const avgCompCagr = meanOf(compCagrArr)
  const excessVsAvgComp = cagrArr.map(r => r - avgCompCagr)
  const downsideDevVsComp = downsideDeviation(excessVsAvgComp, 0)
  const meanExcess = meanOf(excessVsAvgComp) // = cagrStats.mean - avgCompCagr
  const sortinoVsComp = excessVsAvgComp.length ? meanExcess / downsideDevVsComp : NaN

  // Downside deviation vs comparative (actual, window-matched): each window's index return,
  // less the comparative's ACTUAL return in that same window — not the comparative's average
  // across the whole period. entry.diffCagr is already exactly this window-matched series.
  const downsideDevVsCompActual = downsideDeviation(entry.diffCagr, 0)
  // Sortino ratio on the same excess-returns basis as downsideDevVsCompActual above — mirrors
  // sortinoVsFd's own mean-excess-over-downside-deviation pattern, just built on the window-
  // matched comparator excess return instead of the FD excess return.
  const sortinoVsCompActual = entry.diffCagr.length ? meanOf(entry.diffCagr) / downsideDevVsCompActual : NaN
  const correlVsComp = pearsonCorrelation(cagrArr, compCagrArr)
  const classicalStdDev = classicalAnnualizedStdDev(entry.name, state.rangeFromIdx, state.rangeToIdx)

  // Downside deviation & Sortino vs FD: MAR = the resolved Client FD rate (a single fixed
  // number, whether typed manually or derived from an index's whole-range CAGR in Step 6),
  // applied directly to the index's own CAGR series — a separate lens from "vs comparative".
  const excessVsFd = cagrArr.map(r => r - fd)
  const downsideDevVsFd = downsideDeviation(excessVsFd, 0)
  const sortinoVsFd = excessVsFd.length ? meanOf(excessVsFd) / downsideDevVsFd : NaN

  const fdHitCount = cagrArr.filter(r => r >= fd).length
  const expHitCount = cagrArr.filter(r => r >= exp).length

  const diffCagr = entry.diffCagr // day/window-matched diff — used for outperform/underperform counts below, a separate metric
  const outAll = diffCagr.filter(d => d > 0)
  const underAll = diffCagr.filter(d => d < 0)

  // Stress sample redefined: windows where the Negative-Return Comparator (Step 5) itself posted
  // a negative absolute return. Out/underperform within it compares the INDEX against that same
  // Negative-Return Comparator (not the Step-4 Comparative Index).
  const negAbsArr = entry.negWindowsAll.map(w => w.abs)
  const stressIdxs: number[] = []
  for (let k = 0; k < nW; k++) { if (negAbsArr[k] < 0) stressIdxs.push(k) }
  const stressIdxAbs = stressIdxs.map(k => absArr[k])
  const stressNegCompAbs = stressIdxs.map(k => negAbsArr[k])
  const stressDiffAbs = stressIdxs.map(k => absArr[k] - negAbsArr[k])
  const stressOut = stressDiffAbs.filter(d => d > 0)
  const stressUnder = stressDiffAbs.filter(d => d < 0)

  const bestAbs = bestW ? bestW.abs : NaN, bestCagr = bestW ? bestW.cagr : NaN, bestFromTs = bestW ? bestW.startTs : null, bestToTs = bestW ? bestW.endTs : null
  const worstAbs = worstW ? worstW.abs : NaN, worstCagr = worstW ? worstW.cagr : NaN, worstFromTs = worstW ? worstW.startTs : null, worstToTs = worstW ? worstW.endTs : null

  return {
    totalObservations: nW,
    avgAbs: absStats ? absStats.mean : NaN,
    bestAbs, bestCagr, bestFromTs, bestToTs,
    worstAbs, worstCagr, worstFromTs, worstToTs,
    avgCagr: cagrStats ? cagrStats.mean : NaN, maxCagr: cagrStats ? cagrStats.max : NaN, minCagr: cagrStats ? cagrStats.min : NaN, stdCagr: cagrStats ? cagrStats.std : NaN,
    riskAdjReturn,
    downsideDevVsComp, sortinoVsComp,
    downsideDevVsCompActual, sortinoVsCompActual,
    correlVsComp,
    classicalStdDev,
    downsideDevVsFd, sortinoVsFd, effectiveFdRate: fd,
    fdHitCount, fdHitPct: nW ? 100 * fdHitCount / nW : NaN,
    expHitCount, expHitPct: nW ? 100 * expHitCount / nW : NaN,
    outCount: outAll.length, outPct: diffCagr.length ? 100 * outAll.length / diffCagr.length : NaN, outAvgMag: meanOf(outAll),
    underCount: underAll.length, underPct: diffCagr.length ? 100 * underAll.length / diffCagr.length : NaN, underAvgMag: meanOf(underAll),
    stressSampleSize: stressIdxs.length,
    stressAvgIdxReturn: meanOf(stressIdxAbs), stressAvgNegCompReturn: meanOf(stressNegCompAbs),
    stressOutCount: stressOut.length, stressOutPct: stressIdxs.length ? 100 * stressOut.length / stressIdxs.length : NaN, stressOutAvgMag: meanOf(stressOut),
    stressUnderCount: stressUnder.length, stressUnderPct: stressIdxs.length ? 100 * stressUnder.length / stressIdxs.length : NaN, stressUnderAvgMag: meanOf(stressUnder),
  }
}
