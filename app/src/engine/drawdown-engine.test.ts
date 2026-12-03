import { describe, it, expect, beforeAll } from 'vitest'
import { computeDrawdown, computeDrawdownFromSeries } from './drawdown-engine'
import { buildSyntheticDB } from '../test/synthetic-db'
import { loadRealDatasetIntoStore } from '../test/load-real-dataset'
import { DB } from '../state/store'
import { pct } from './format'

describe('computeDrawdown — golden-fixture regression (real bundled dataset)', () => {
  beforeAll(() => { loadRealDatasetIntoStore() })

  it('matches scenario3: Nifty 50 TRI worst drawdown episode, full range (the 2008 crash)', () => {
    const dd = computeDrawdown('Nifty 50 TRI', 0, DB.dates.length - 1)
    expect(dd.episodes.length).toBe(219)
    const worst = dd.episodes.reduce((a, b) => (b.troughDD < a.troughDD ? b : a))
    expect(new Date(worst.peakDate).toISOString().slice(0, 10)).toBe('2008-01-08')
    expect(new Date(worst.troughDate).toISOString().slice(0, 10)).toBe('2008-10-27')
    expect(worst.recoveryDate && new Date(worst.recoveryDate).toISOString().slice(0, 10)).toBe('2010-10-01')
    expect(pct(worst.troughDD, 3)).toBe('-59.495%')
  })
})

describe('computeDrawdown — synthetic episode-lifecycle test', () => {
  // Hand-traced series: peak(100) -> trough(80) -> partial recovery -> full recovery (closes
  // episode 1) -> new peak(105) -> ongoing decline (episode 2 stays open at range end).
  it('opens an episode, deepens the trough only on a new low, closes it on full recovery (>= old peak), and leaves a range-end decline open', () => {
    buildSyntheticDB(
      ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04', '2020-01-05', '2020-01-06', '2020-01-07', '2020-01-08'],
      { X: [100, 90, 80, 85, 95, 100, 105, 95] },
    )
    const dd = computeDrawdown('X', 0, 7)
    expect(dd.rows.length).toBe(8)
    expect(dd.episodes.length).toBe(2)

    const [ep1, ep2] = dd.episodes
    expect(ep1.peakIdx).toBe(0)
    expect(ep1.peakVal).toBe(100)
    expect(ep1.troughIdx).toBe(2) // trough deepens 90->80 at idx2, then 85/95 don't deepen it further
    expect(ep1.troughVal).toBe(80)
    expect(ep1.troughDD).toBeCloseTo(-0.2, 10)
    expect(ep1.recoveryIdx).toBe(5) // closes the moment the series is back >= the old peak (100)

    expect(ep2.peakIdx).toBe(6)
    expect(ep2.peakVal).toBe(105)
    expect(ep2.troughIdx).toBe(7)
    expect(ep2.troughDD).toBeCloseTo(95 / 105 - 1, 10)
    expect(ep2.recoveryIdx).toBeNull() // still in drawdown at the end of the requested range
  })

  it('returns no rows/episodes when the series has no data at all in the requested range', () => {
    buildSyntheticDB(['2020-01-01', '2020-01-02'], { X: [null, null] })
    expect(computeDrawdown('X', 0, 1)).toEqual({ rows: [], episodes: [] })
  })
})

describe('computeDrawdownFromSeries — works on a raw array/dates pair not registered in DB/combos/glides', () => {
  it('matches the same hand-traced episode lifecycle as computeDrawdown, called directly on the array', () => {
    const dates = [0, 86400000, 172800000, 259200000, 345600000, 432000000, 518400000, 604800000]
    const series = new Float64Array([100, 90, 80, 85, 95, 100, 105, 95])
    const dd = computeDrawdownFromSeries(series, dates, 0, 7)
    expect(dd.rows.length).toBe(8)
    expect(dd.episodes.length).toBe(2)
    expect(dd.episodes[0].troughVal).toBe(80)
    expect(dd.episodes[0].troughDD).toBeCloseTo(-0.2, 10)
    expect(dd.episodes[1].troughIdx).toBe(7)
  })
  it('computeDrawdown (by name) and computeDrawdownFromSeries (raw array) agree on the real dataset', () => {
    buildSyntheticDB(
      ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04'],
      { Y: [100, 80, 90, 120] },
    )
    const byName = computeDrawdown('Y', 0, 3)
    const direct = computeDrawdownFromSeries(new Float64Array([100, 80, 90, 120]), DB.dates, 0, 3)
    expect(direct).toEqual(byName)
  })
})
