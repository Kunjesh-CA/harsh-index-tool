import { describe, it, expect } from 'vitest'
import { navDump, excelSerial } from './nav-dump'

const D = (iso: string) => Date.parse(iso + 'T00:00:00Z')
const dates = ['2020-01-01', '2020-01-02', '2020-01-03', '2020-01-06', '2020-01-07'].map(D)
const N = NaN
const series: Record<string, number[]> = {
  A: [N, 10, 11, 12, N],     // starts late, ends early
  B: [N, N, 20, N, 22],      // gap in the middle
  Combo: [N, 100, 101, 102, 103],
}
const get = (n: string) => series[n] ? Float64Array.from(series[n]) : undefined

describe('excelSerial', () => {
  it('matches Excel day numbers', () => {
    expect(excelSerial(D('1970-01-01'))).toBe(25569)
    expect(excelSerial(D('2020-01-01'))).toBe(43831)
  })
})

describe('navDump', () => {
  it('spans the earliest start to the latest end, with nulls where a series has no value', () => {
    const d = navDump(['A', 'B'], dates, get)
    expect(d.header).toEqual(['Date', 'A', 'B'])
    expect(d.rows).toEqual([
      [excelSerial(dates[1]), 10, null],
      [excelSerial(dates[2]), 11, 20],
      [excelSerial(dates[3]), 12, null],
      [excelSerial(dates[4]), null, 22],
    ])
  })
  it('leaves out dates where no series has a value', () => {
    expect(navDump(['B'], dates, get).rows.map(r => r[1])).toEqual([20, 22])
  })
  it('includes combination and glide columns like any other series', () => {
    const d = navDump(['A', 'Combo'], dates, get)
    expect(d.rows).toHaveLength(4)
    expect(d.rows[3]).toEqual([excelSerial(dates[4]), null, 103])
  })
  it('gives an empty sheet body when nothing has data, and tolerates unknown names', () => {
    expect(navDump(['Missing'], dates, get).rows).toEqual([])
    expect(navDump([], dates, get)).toEqual({ header: ['Date'], rows: [] })
  })
})
