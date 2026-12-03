import { describe, it, expect } from 'vitest'
import { forwardFillGaps } from './forward-fill'

describe('forwardFillGaps', () => {
  it('leaves a leading NaN run untouched', () => {
    const cols = { A: new Float64Array([NaN, NaN, 100, 105]) }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([NaN, NaN, 100, 105])
  })

  it('fills an interior single-day gap from the previous value', () => {
    const cols = { A: new Float64Array([100, NaN, 105]) }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([100, 100, 105])
  })

  it('fills an interior multi-day gap, carrying the same value across the run, and preserves the true resumption-day value', () => {
    const cols = { A: new Float64Array([100, NaN, NaN, NaN, 200]) }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([100, 100, 100, 100, 200])
  })

  it('leaves a trailing NaN run untouched', () => {
    const cols = { A: new Float64Array([100, 105, NaN, NaN]) }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([100, 105, NaN, NaN])
  })

  it('leaves a column with no gaps unchanged', () => {
    const cols = { A: new Float64Array([100, 105, 110]) }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([100, 105, 110])
  })

  it('leaves an all-NaN column untouched, no throw', () => {
    const cols = { A: new Float64Array([NaN, NaN, NaN]) }
    expect(() => forwardFillGaps(cols)).not.toThrow()
    expect(Array.from(cols.A).every(v => Number.isNaN(v))).toBe(true)
  })

  it('handles leading, interior, and trailing gaps together in one column', () => {
    const cols = { A: new Float64Array([NaN, 100, NaN, 105, NaN]) }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([NaN, 100, 100, 105, NaN])
  })

  it('fills multiple columns independently, each using its own [first, last] bounds', () => {
    const cols = {
      A: new Float64Array([100, NaN, 110]),
      B: new Float64Array([NaN, 50, 55]),
    }
    forwardFillGaps(cols)
    expect(Array.from(cols.A)).toEqual([100, 100, 110])
    expect(Array.from(cols.B)).toEqual([NaN, 50, 55])
  })
})
