// Parses the data embedded in index.html's <script id="csv-data"> block:
// a header row `Date,<series 1>,<series 2>,...` then `YYYYMMDD,v1,v2,...` rows.
// A blank cell means the series has no value that day (stored as NaN; interior
// gaps are then carried forward by setDatabase -> forwardFillGaps).
import Papa from 'papaparse'
import { setDatabase, reassignAllColors } from '../state/store'

export function parseCSVData(text: string): void {
  const parsed = Papa.parse(text, { header: true, dynamicTyping: true, skipEmptyLines: true })
  const rows = parsed.data as Record<string, any>[]
  const names = (parsed.meta.fields || []).filter(f => f !== 'Date')
  const dates: number[] = [], dateStrs: string[] = []
  const cols: Record<string, Float64Array> = {}
  names.forEach(n => cols[n] = new Float64Array(rows.length))
  rows.forEach((r, i) => {
    const ds = String(r['Date'])
    const y = +ds.slice(0, 4), m = +ds.slice(4, 6), d = +ds.slice(6, 8)
    dates.push(Date.UTC(y, m - 1, d))
    dateStrs.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    names.forEach(n => {
      const v = r[n]
      cols[n][i] = (v === null || v === undefined || v === '') ? NaN : +v
    })
  })
  setDatabase({ dates, dateStrs, cols }, names)
  reassignAllColors()
}
