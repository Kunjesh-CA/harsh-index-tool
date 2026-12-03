import { describe, it, expect, beforeAll } from 'vitest'
import { computeRollingWindows } from './rolling-engine'
import { statSummary } from './stats-engine'
import { pct } from './format'
import { buildSyntheticDB } from '../test/synthetic-db'
import { loadRealDatasetIntoStore } from '../test/load-real-dataset'
import { DB } from '../state/store'

describe('computeRollingWindows — golden-fixture regression (real bundled dataset)', () => {
  // Cross-checks fixtures/golden-fixtures-output.json scenarios 1-2, generated from the
  // pre-decomposition monolith (_V16.html), against the extracted engine module — this is
  // the highest-value check that Phase 2's extraction changed nothing about the math.
  beforeAll(() => { loadRealDatasetIntoStore() })

  it('matches scenario1: Nifty 50 TRI, 1-year rolling CAGR, full range', () => {
    const rFrom = 0, rTo = DB.dates.length - 1
    const w = computeRollingWindows('Nifty 50 TRI', 1, 'years', rFrom, rTo)
    expect(w.length).toBe(4961)
    expect(new Date(w[0].startTs).toISOString().slice(0, 10)).toBe('2005-04-01')
    expect(new Date(w[0].endTs).toISOString().slice(0, 10)).toBe('2006-03-31')
    expect(pct(w[0].cagr, 3)).toBe('67.383%')
    expect(new Date(w[w.length - 1].startTs).toISOString().slice(0, 10)).toBe('2025-03-28')
    expect(new Date(w[w.length - 1].endTs).toISOString().slice(0, 10)).toBe('2026-03-27')
    expect(pct(w[w.length - 1].cagr, 3)).toBe('-1.891%')
    const s = statSummary(w.map(x => x.cagr))!
    expect(pct(s.mean, 3)).toBe('15.894%')
    expect(pct(s.median, 3)).toBe('13.125%')
    expect(pct(s.min, 3)).toBe('-55.296%')
    expect(pct(s.max, 3)).toBe('100.861%')
    expect(pct(s.std, 3)).toBe('22.929%')
  })

  it('matches scenario2: Nifty 50 TRI, 5-year rolling CAGR, full range', () => {
    const rFrom = 0, rTo = DB.dates.length - 1
    const w = computeRollingWindows('Nifty 50 TRI', 5, 'years', rFrom, rTo)
    expect(w.length).toBe(3969)
    const s = statSummary(w.map(x => x.cagr))!
    expect(pct(s.mean, 3)).toBe('12.594%')
    expect(pct(s.median, 3)).toBe('13.078%')
    expect(pct(s.min, 3)).toBe('-1.027%')
    expect(pct(s.max, 3)).toBe('26.579%')
    expect(pct(s.std, 3)).toBe('4.732%')
  })
})

describe('computeRollingWindows — synthetic edge cases', () => {
  it('finds an exact-match window and computes abs/cagr correctly', () => {
    buildSyntheticDB(['2020-01-01', '2020-12-31'], { X: [100, 110] })
    const w = computeRollingWindows('X', 1, 'years', 0, 1)
    expect(w.length).toBe(1)
    const win = w[0]
    expect(win.i).toBe(0)
    expect(win.j).toBe(1)
    expect(win.startTs).toBe(Date.UTC(2020, 0, 1))
    expect(win.endTs).toBe(Date.UTC(2020, 11, 31))
    expect(win.startVal).toBe(100)
    expect(win.endVal).toBe(110)
    expect(win.abs).toBeCloseTo(0.1, 10)
    expect(win.cagr).toBeCloseTo(0.1, 10)
  })

  it('accepts a match within the 6-day tolerance when no exact date exists', () => {
    // target for a 1-year window from 2020-01-01 is addPeriodMinusDay -> 2020-12-31;
    // nearest available date is 2021-01-04, 4 days away (within TOL) -> included
    buildSyntheticDB(['2020-01-01', '2021-01-04'], { X: [100, 121] })
    const w = computeRollingWindows('X', 1, 'years', 0, 1)
    expect(w.length).toBe(1)
    expect(w[0].j).toBe(1)
    expect(w[0].abs).toBeCloseTo(0.21, 10)
  })

  it('breaks (returns no windows) once the nearest date exceeds the 6-day tolerance', () => {
    // nearest available date is 2021-01-10, 10 days from the 2020-12-31 target -> excluded,
    // and computeRollingWindows breaks the whole loop rather than skipping just this window
    buildSyntheticDB(['2020-01-01', '2021-01-10'], { X: [100, 121] })
    const w = computeRollingWindows('X', 1, 'years', 0, 1)
    expect(w).toEqual([])
  })

  it('breaks once a window\'s target date would fall beyond the requested range', () => {
    buildSyntheticDB(['2020-01-01', '2020-06-15', '2020-12-31'], { X: [100, 105, 110] })
    // i=0 (Jan 1): target 2020-12-31 matches index 2 exactly -> included
    // i=1 (Jun 15): target would be 2021-06-14, beyond rIdxEnd (2020-12-31) -> break, i=2 never tried
    const w = computeRollingWindows('X', 1, 'years', 0, 2)
    expect(w.length).toBe(1)
    expect(w[0].i).toBe(0)
    expect(w[0].j).toBe(2)
  })

  it('skips a start date where the series itself is NaN (not yet live)', () => {
    buildSyntheticDB(['2020-01-01', '2020-06-15', '2020-12-31'], { X: [null, 105, 110] })
    const w = computeRollingWindows('X', 1, 'years', 0, 2)
    expect(w).toEqual([]) // i=0 skipped (NaN); i=1's target (2021-06-14) exceeds range -> break
  })
})

describe('computeRollingWindows — days unit (row-index stepping, not calendar-date search)', () => {
  it('steps by exact row index for n=1 day, and cagr degenerates to abs', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-06'], { X: [100, 101, 103, 99] })
    const w = computeRollingWindows('X', 1, 'days', 0, 3)
    expect(w.length).toBe(3)
    expect(w.map(x => [x.i, x.j])).toEqual([[0, 1], [1, 2], [2, 3]])
    expect(w[0].abs).toBeCloseTo(0.01, 10)
    expect(w[0].cagr).toBeCloseTo(w[0].abs, 10) // no annualization for a days-unit window
    expect(w[1].abs).toBeCloseTo(103 / 101 - 1, 10)
    expect(w[2].abs).toBeCloseTo(99 / 103 - 1, 10)
  })

  it('steps by n rows (not calendar days) for n=2 days, unaffected by weekend gaps', () => {
    // 2020-01-03 is a Friday, 2020-01-06 the following Monday -- a calendar-date search for
    // "+2 days" would land on a Sunday and misbehave; row-index stepping just uses i+2.
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-06'], { X: [100, 101, 103, 99] })
    const w = computeRollingWindows('X', 2, 'days', 0, 3)
    expect(w.length).toBe(2)
    expect(w.map(x => [x.i, x.j])).toEqual([[0, 2], [1, 3]])
    expect(w[0].abs).toBeCloseTo(103 / 100 - 1, 10)
  })

  it('stops (breaks) once i+n exceeds the requested range, rather than nearest-date searching', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03'], { X: [100, 101, 103] })
    const w = computeRollingWindows('X', 5, 'days', 0, 2)
    expect(w).toEqual([])
  })

  it('regression: real dataset, 1-day period produces one window per consecutive trading-day pair (no Friday drops)', () => {
    loadRealDatasetIntoStore()
    const rFrom = 0, rTo = DB.dates.length - 1
    const w = computeRollingWindows('Nifty 50 TRI', 1, 'days', rFrom, rTo)
    expect(w.length).toBe(rTo - rFrom) // previously 0 -- the bug this fix addresses
    expect(w.every(x => x.j === x.i + 1)).toBe(true)
    expect(w.every(x => x.cagr === x.abs)).toBe(true)
  })
})
