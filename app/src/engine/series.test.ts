import { describe, it, expect, beforeAll } from 'vitest'
import { buildComboSeries, seriesValidBounds, computeIndexCagrOverRange } from './series'
import { buildSyntheticDB } from '../test/synthetic-db'
import { loadRealDatasetIntoStore } from '../test/load-real-dataset'
import { DB } from '../state/store'
import { pct } from './format'

describe('buildComboSeries — golden-fixture regression (real bundled dataset)', () => {
  beforeAll(() => { loadRealDatasetIntoStore() })

  it('matches scenario4: 50/50 combo of Nifty 50 TRI + Nifty 50 Equal Weight TRI, full-range CAGR', () => {
    const series = buildComboSeries({ 'Nifty 50 TRI': 0.5, 'Nifty 50 Equal Weight TRI': 0.5 })
    let k0 = -1
    for (let t = 0; t < series.length; t++) { if (!isNaN(series[t])) { k0 = t; break } }
    const kEnd = series.length - 1
    expect(new Date(DB.dates[k0]).toISOString().slice(0, 10)).toBe('2005-04-01')
    expect(new Date(DB.dates[kEnd]).toISOString().slice(0, 10)).toBe('2026-03-30')
    expect(series[k0].toFixed(2)).toBe('1000.00')
    expect(series[kEnd].toFixed(2)).toBe('15164.60')
    const yrs = (DB.dates[kEnd] - DB.dates[k0]) / (365.25 * 86400000)
    expect(yrs.toFixed(2)).toBe('20.99')
    const cagr = Math.pow(series[kEnd] / series[k0], 1 / yrs) - 1
    expect(pct(cagr, 3)).toBe('13.827%')
  })
})

describe('buildComboSeries — synthetic edge cases', () => {
  it('starts only once every weighted component has data (first full overlap), not the union', () => {
    // A is live from day 0, B only from day 1 -> k0 must be 1, not 0
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03'], {
      A: [100, 105, 110],
      B: [null, 100, 105],
    })
    const series = buildComboSeries({ A: 0.5, B: 0.5 })
    expect(Number.isNaN(series[0])).toBe(true)
    expect(series[1]).toBe(1000)
    const rA = 110 / 105 - 1, rB = 105 / 100 - 1
    expect(series[2]).toBeCloseTo(1000 * (1 + 0.5 * rA + 0.5 * rB), 10)
  })

  it('treats a data gap (NaN) as a 0% return for that component on that day, not a NaN-propagating one', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03'], {
      A: [100, 110, 121], // +10% every day
      B: [100, 105, null], // gap on day 3
    })
    const series = buildComboSeries({ A: 0.5, B: 0.5 })
    expect(series[0]).toBe(1000)
    expect(series[1]).toBeCloseTo(1000 * (1 + 0.5 * 0.1 + 0.5 * 0.05), 10) // 1075
    // day 3: A returns 10%, B is NaN -> contributes 0%, not NaN
    const expectedDay3 = series[1] * (1 + 0.5 * (121 / 110 - 1) + 0.5 * 0)
    expect(series[2]).toBeCloseTo(expectedDay3, 10)
    expect(Number.isNaN(series[2])).toBe(false)
  })

  it('returns an all-NaN series when the weighted components never all overlap', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02'], {
      A: [100, null],
      B: [null, 100],
    })
    const series = buildComboSeries({ A: 0.5, B: 0.5 })
    expect(Array.from(series).every(v => Number.isNaN(v))).toBe(true)
  })
})

describe('buildComboSeries — interior gap is forward-filled before combo math ever sees it', () => {
  it('reflects the true price jump on the resumption day, not a zeroed one', () => {
    // B has a genuine interior gap (days 2-3), forward-filled by setDatabase/buildSyntheticDB
    // before buildComboSeries runs, so B's return on day 4 is the real jump from its last
    // known value (105) to its next reported one (115) -- not silently zeroed.
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04', '2020-01-05'], {
      A: [100, 110, 121, 133.1, 146.41], // +10% every day
      B: [100, 105, null, null, 115],
    })
    const series = buildComboSeries({ A: 0.5, B: 0.5 })
    const rA = 146.41 / 133.1 - 1
    const rB = 115 / 105 - 1 // true jump across the filled gap, not 0
    const expectedDay5 = series[3] * (1 + 0.5 * rA + 0.5 * rB)
    expect(series[4]).toBeCloseTo(expectedDay5, 10)
  })
})

describe('seriesValidBounds', () => {
  it('finds the first and last non-NaN index for a plain index column', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04'], {
      A: [null, 100, 105, null],
    })
    expect(seriesValidBounds('A')).toEqual({ first: 1, last: 2 })
  })
})

describe('computeIndexCagrOverRange', () => {
  it('computes CAGR between the first and last valid points within the requested range', () => {
    buildSyntheticDB(['2020-01-01', '2021-01-01'], { A: [100, 110] })
    const result = computeIndexCagrOverRange('A', 0, 1)!
    expect(result.clamped).toBe(false)
    // 2020 is a leap year, so this span is 366 days, not exactly 365.25 -> yrs is not exactly 1;
    // recompute the same way the function does rather than assume a round CAGR.
    const yrs = (Date.UTC(2021, 0, 1) - Date.UTC(2020, 0, 1)) / (365.25 * 86400000)
    expect(result.cagr).toBeCloseTo(Math.pow(1.1, 1 / yrs) - 1, 10)
  })
  it('clamps to the series\' own valid bounds and flags it when the requested range extends past available data', () => {
    buildSyntheticDB(['2020-01-01', '2020-06-01', '2021-01-01'], { A: [null, 100, 110] })
    const result = computeIndexCagrOverRange('A', 0, 2)!
    expect(result.fromIdx).toBe(1)
    expect(result.toIdx).toBe(2)
    expect(result.clamped).toBe(true)
  })
  it('returns null when there is no usable (i<j) data in range', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02'], { A: [null, null] })
    expect(computeIndexCagrOverRange('A', 0, 1)).toBeNull()
  })
})
