// Test helper: builds a small, hand-verifiable IndexDatabase and installs it
// into state/store, for engine tests that need exact expected values rather
// than the real 5,200-row dataset (see load-real-dataset.ts for that).
import { setDatabase, resetCombos } from '../state/store'
import type { IndexDatabase, CatalogueEntry } from '../types'

/** dateStrs like '2020-01-01'; cols values may be null to represent a gap (NaN). `catalogue` is
 * optional (defaults to none, same as omitting it from setDatabase) — needed by tests exercising
 * catalogue-driven behavior (e.g. tracking-error-engine's benchmark mapping). */
export function buildSyntheticDB(dateStrs: string[], cols: Record<string, (number | null)[]>, catalogue?: Record<string, CatalogueEntry>): void {
  const dates = dateStrs.map(s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)))
  const dbCols: Record<string, Float64Array> = {}
  const names = Object.keys(cols)
  names.forEach(n => {
    const arr = new Float64Array(dateStrs.length)
    cols[n].forEach((v, i) => { arr[i] = v === null ? NaN : v })
    dbCols[n] = arr
  })
  const DB: IndexDatabase = { dates, dateStrs: dateStrs.slice(), cols: dbCols }
  setDatabase(DB, names, catalogue)
  resetCombos()
}
