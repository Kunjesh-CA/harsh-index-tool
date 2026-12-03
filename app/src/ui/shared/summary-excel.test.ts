// @ts-nocheck
import { describe, it, expect, beforeAll } from 'vitest'
import * as XLSX from 'xlsx-js-style'

// summary-tab.ts registers a window resize listener on import; give it a stand-in.
globalThis.window ??= { addEventListener() {} }

let buildSummarySheet, store
const D = (iso) => Date.parse(iso + 'T00:00:00Z')

const entry = (name, n, label, analysis) => ({ name, n, unit: 'years', label, analysis: { totalObservations: 1200, ...analysis } })

beforeAll(async () => {
  store = await import('../../state/store')
  ;({ buildSummarySheet } = await import('./summary-excel'))
  store.DB.dates = [D('2015-01-01'), D('2025-12-31')]
  Object.assign(store.state, {
    rangeFromIdx: 0, rangeToIdx: 1, compIndex: 'Nifty 50 TRI', negIndex: 'Nifty 50 TRI',
    fdRate: 0.07, expRate: 0.12, fdIndexName: '', investmentAmount: 100000,
    results: {
      drawdowns: { Alpha: { rows: [{ dd: -0.2 }, { dd: -0.35 }] }, Beta: { rows: [{ dd: -0.1 }] } },
      byIndexPeriod: [
        entry('Beta', 3, '3Y', { avgCagr: -0.02, worstCagr: -0.1, worstAbs: -0.27, worstFromTs: D('2018-01-01'), worstToTs: D('2021-01-01'), outCount: 5, outPct: 25 }),
        entry('Alpha', 3, '3Y', { avgCagr: 0.12, worstCagr: 0.01, worstAbs: 0.03, worstFromTs: D('2019-01-01'), worstToTs: D('2022-01-01'), outCount: 15, outPct: 75 }),
        entry('Alpha', 1, '1Y', { avgCagr: 0.1 }),
      ],
    },
  })
  store.colorOf.Alpha = '#C9A54A'
  store.colorOf.Beta = 'hsl(120,62%,58%)'
})

const cell = (ws, ref) => ws[ref]
const find = (ws, text) => Object.keys(ws).find(k => !k.startsWith('!') && ws[k].v === text)

describe('buildSummarySheet', () => {
  it('lays out title, merged group headers, period rows (longest first) and rows by name', () => {
    const ws = buildSummarySheet({ visibleOnly: false })
    expect(cell(ws, 'A1').v).toBe('Analysis table')
    expect(cell(ws, 'A2').v).toMatch(/Comparative index: Nifty 50 TRI/)
    expect(cell(ws, 'A4').v).toBe('Index')
    expect(cell(ws, 'B4').v).toBe('ROLLING RETURN PROFILE')
    // Worst window expands to %, ₹ and window columns
    expect(cell(ws, 'B5').v).toBe('Worst window (CAGR)')
    expect(cell(ws, 'C5').v).toBe('Worst window (CAGR) (₹)')
    expect(cell(ws, 'D5').v).toBe('Worst window (CAGR) — window')
    expect(cell(ws, 'A6').v).toMatch(/^3Y — N = 1,200 OBSERVATIONS/)
    expect([cell(ws, 'A7').v, cell(ws, 'A8').v]).toEqual(['Alpha', 'Beta'])
    expect(cell(ws, 'A9').v).toMatch(/^1Y/)
    expect(cell(ws, 'A10').v).toBe('Alpha')
    expect(ws['!merges']).toContainEqual({ s: { r: 3, c: 0 }, e: { r: 4, c: 0 } })
  })
  it('keeps values numeric with number formats, ₹ and windows in their own columns, coloured by sign', () => {
    const ws = buildSummarySheet({ visibleOnly: false })
    const worst = cell(ws, 'B8') // Beta, 3Y
    expect(worst).toMatchObject({ t: 'n', v: -0.1, z: '0.00%' })
    expect(worst.s.font.color.rgb).toBe('C43F35')
    expect(cell(ws, 'C8')).toMatchObject({ t: 'n', z: '"₹"#,##0' })
    expect(cell(ws, 'C8').v).toBeCloseTo(73000)
    expect(cell(ws, 'D8').v).toBe('01-Jan-18 to 01-Jan-21')
    expect(cell(ws, 'B7').s.font.color.rgb).toBe('1F8F6B')
    expect(cell(ws, 'A8').s.font.color.rgb).toMatch(/^[0-9A-F]{6}$/)
    // count (%) splits into count and a real percentage
    const outCount = find(ws, 'Outperformed comparative — count (%) — count')
    expect(outCount).toBeTruthy()
    const col = XLSX.utils.decode_cell(outCount).c
    expect(cell(ws, XLSX.utils.encode_cell({ r: 6, c: col })).v).toBe(15)
    expect(cell(ws, XLSX.utils.encode_cell({ r: 6, c: col + 1 }))).toMatchObject({ v: 0.75, z: '0.0%' })
    // missing values show a dash, as on screen
    expect(cell(ws, 'B10').v).toBe('—')
  })
  it('writes a workbook SheetJS can read back', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, buildSummarySheet({ visibleOnly: true }), 'Analysis Summary')
    const back = XLSX.read(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    expect(back.Sheets['Analysis Summary'].A1.v).toBe('Analysis table')
  })
  it('writes the cell styles into the file (fills and the red/green fonts)', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, buildSummarySheet({ visibleOnly: false }), 'Analysis Summary')
    const raw = XLSX.write(wb, { type: 'binary', bookType: 'xlsx', compression: false })
    expect(raw).toContain('C43F35')
    expect(raw).toContain('1F8F6B')
    expect(raw).toContain('E9E5DA')
  })
})
