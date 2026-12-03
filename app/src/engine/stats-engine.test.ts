import { describe, it, expect, beforeAll } from 'vitest'
import { statSummary, meanOf, downsideDeviation, computeAnalysisStats, classicalAnnualizedStdDev } from './stats-engine'
import { computeRollingWindows } from './rolling-engine'
import { getSeries } from './series'
import { periodYears } from './dates'
import { pct } from './format'
import { loadRealDatasetIntoStore } from '../test/load-real-dataset'
import { DB, state } from '../state/store'
import type { ResultEntry } from '../types'

describe('statSummary / meanOf / downsideDeviation — pure math', () => {
  it('statSummary computes count/mean/median/min/max/std', () => {
    const s = statSummary([1, 2, 3, 4, 5])!
    expect(s).toEqual({ count: 5, mean: 3, median: 3, min: 1, max: 5, std: Math.sqrt(2) })
  })
  it('statSummary returns null for an empty array', () => {
    expect(statSummary([])).toBeNull()
  })
  it('meanOf returns NaN for an empty array (not 0 — an empty sample has no mean)', () => {
    expect(meanOf([])).toBeNaN()
    expect(meanOf([2, 4, 6])).toBe(4)
  })
  it('downsideDeviation only counts shortfall below the MAR, ignoring upside', () => {
    // MAR = 0: only the -0.1 counts; the +0.2 contributes 0
    expect(downsideDeviation([-0.1, 0.2], 0)).toBeCloseTo(Math.sqrt((0.1 * 0.1 + 0) / 2), 10)
  })
  it('downsideDeviation returns NaN for an empty array', () => {
    expect(downsideDeviation([], 0)).toBeNaN()
  })
})

describe('computeAnalysisStats — golden-fixture regression (real bundled dataset)', () => {
  // Reproduces the exact entry-construction pattern app-shell.ts's computeAllResults() uses
  // (windows/compWindows/negWindowsAll/diffAbs/diffCagr), then calls the real
  // computeAnalysisStats() — exercising the same code path the app itself uses, cross-checked
  // against fixtures/golden-fixtures-output.json scenario5.
  beforeAll(() => {
    loadRealDatasetIntoStore()
    state.compIndex = 'Nifty 50 TRI'
    state.negIndex = 'Nifty 50 TRI' // unused by the metrics this scenario checks
    state.fdRate = 0.07
    state.fdIndexName = ''
    state.expRate = 0.12 // unused by the metrics this scenario checks
  })

  it('matches scenario5: NIFTY 100 Alpha 30 TRI vs Nifty 50 TRI, 5-year rolling, manual FD=7%', () => {
    const name = 'NIFTY 100 Alpha 30 TRI', comp = state.compIndex!
    const rFrom = 0, rTo = DB.dates.length - 1
    const windows = computeRollingWindows(name, 5, 'years', rFrom, rTo)
    const yrs = periodYears(5, 'years')
    const compSeries = getSeries(comp)
    const compWindows = windows.map(w => {
      const sv = compSeries[w.i], ev = compSeries[w.j]
      return { abs: ev / sv - 1, cagr: Math.pow(ev / sv, 1 / yrs) - 1 }
    })
    const negSeries = getSeries(state.negIndex!)
    const negWindowsAll = windows.map(w => {
      const sv = negSeries[w.i], ev = negSeries[w.j]
      return { abs: ev / sv - 1, cagr: Math.pow(ev / sv, 1 / yrs) - 1 }
    })
    const diffAbs = windows.map((w, i) => w.abs - compWindows[i].abs)
    const diffCagr = windows.map((w, i) => w.cagr - compWindows[i].cagr)
    const entry: Omit<ResultEntry, 'analysis'> = {
      name, n: 5, unit: 'years', label: '5 Years',
      windows, compWindows, negWindowsAll, fdWindowsAll: null,
      diffAbs, diffCagr, negRows: [],
    }
    state.rangeFromIdx = rFrom
    state.rangeToIdx = rTo
    const analysis = computeAnalysisStats(entry)

    expect(analysis.totalObservations).toBe(3969)
    expect(pct(analysis.avgCagr, 3)).toBe('15.476%')
    expect(pct(analysis.stdCagr, 3)).toBe('6.737%')
    expect(analysis.riskAdjReturn.toFixed(4)).toBe('1.2581')
    expect(pct(analysis.downsideDevVsComp, 3)).toBe('4.282%')
    expect(analysis.sortinoVsComp.toFixed(4)).toBe('0.6729')
    expect(pct(analysis.downsideDevVsCompActual, 3)).toBe('2.067%')
    expect(pct(analysis.downsideDevVsFd, 3)).toBe('2.301%')
    expect(analysis.sortinoVsFd.toFixed(4)).toBe('3.6827')
    expect(analysis.fdHitCount).toBe(3430)
    expect(pct(analysis.fdHitPct / 100, 1)).toBe('86.4%')
    // sortinoVsCompActual mirrors sortinoVsFd's own pattern exactly (mean excess / downside
    // deviation, same basis) applied to entry.diffCagr/downsideDevVsCompActual instead of the FD pair
    expect(analysis.sortinoVsCompActual.toFixed(4)).toBe((meanOf(diffCagr) / analysis.downsideDevVsCompActual).toFixed(4))
    // classicalStdDev: independently recomputed here via the same exported helper, over the
    // identical [rFrom,rTo] range, as a structural check — the golden-fixture value below pins
    // the actual number so a future change to the helper's math still gets caught.
    expect(analysis.classicalStdDev).toBe(classicalAnnualizedStdDev(name, rFrom, rTo))
    expect(pct(analysis.classicalStdDev, 3)).toBe('22.108%')
  })

  it('classicalStdDev is NaN (not a throw) for a name that is not a real index/combo — the Glide-cohort guard the Glide vs Index tab relies on', () => {
    const windows = computeRollingWindows('NIFTY 100 Alpha 30 TRI', 5, 'years', 0, DB.dates.length - 1)
    const entry: Omit<ResultEntry, 'analysis'> = {
      name: 'Some Saved Glide', n: 5, unit: 'years', label: '5 Years',
      windows, compWindows: windows.map(() => ({ abs: 0, cagr: 0 })), negWindowsAll: windows.map(() => ({ abs: 0, cagr: 0 })), fdWindowsAll: null,
      diffAbs: windows.map(() => 0), diffCagr: windows.map(() => 0), negRows: [],
    }
    state.rangeFromIdx = 0
    state.rangeToIdx = DB.dates.length - 1
    expect(computeAnalysisStats(entry).classicalStdDev).toBeNaN()
  })
})
