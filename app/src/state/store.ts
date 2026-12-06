// Consolidated cross-tab state. Front-loaded from Phase 3 into Phase 2 step
// 2.1 out of mechanical necessity — engine/series.ts and everything after it
// needs somewhere to import DB/combos from. Tab-local view state
// (screenerChecked, rollingReturnMode, currentDD, etc.) stays in its own tab
// module — see the Phase 3 review note in the plan, not here.
import type {
  IndexDatabase,
  ComboEntry,
  AppState,
  CatalogueEntry,
  Period,
} from '../types'
import { PALETTE } from '../charts/chart-theme'
import { forwardFillGaps } from '../data/forward-fill'

export let INDEX_NAMES: string[] = [] // dynamic list of base index column names from whatever source is loaded
export let colorOf: Record<string, string> = {}

export function assignColor(name: string, i: number): void {
  if (i < PALETTE.length) { colorOf[name] = PALETTE[i]; return }
  const hue = Math.round((360 * i / Math.max(INDEX_NAMES.length, 1)) % 360)
  colorOf[name] = `hsl(${hue},62%,58%)`
}

export function reassignAllColors(): void {
  colorOf = {}
  INDEX_NAMES.forEach((n, i) => assignColor(n, i))
  Object.keys(combos).forEach((n, i) => assignColor(n, INDEX_NAMES.length + i))
}

export let DB: IndexDatabase = { dates: [], dateStrs: [], cols: {} }
/** Name -> {category, startTs} from an optional catalogue file, resolved at load time
 * (data/parse.ts's loadMultipleFilesIntoDB). Every name in INDEX_NAMES has an entry
 * (category 'Uncategorized' when no catalogue was supplied or no row matched). */
export let CATALOGUE: Record<string, CatalogueEntry> = {}
export let combos: Record<string, ComboEntry> = {}
export let dataSourceLabel = 'Embedded data'

export const state: AppState = {
  selectedIndices: new Set(),
  periods: {},
  rangeFromIdx: null, rangeToIdx: null,
  compIndex: null, negIndex: null,
  fdRate: 7, expRate: 10, fdIndexName: '', fdSourceLabel: 'entered manually',
  investmentAmount: 100000,
  results: null,
}

/** Replaces DB/INDEX_NAMES wholesale after a new dataset loads (sample, CSV,
 * or workbook upload) — the only place these `let` bindings get reassigned
 * rather than mutated in place, since data/parse.ts builds a fresh object.
 * Forward-fills interior gaps here (not in parse.ts) so every loader -- and
 * the test suite's buildSyntheticDB -- gets the same treatment for free. */
export function setDatabase(next: IndexDatabase, indexNames: string[], catalogue?: Record<string, CatalogueEntry>): void {
  forwardFillGaps(next.cols)
  DB = next
  INDEX_NAMES = indexNames
  CATALOGUE = catalogue ? { ...catalogue } : {}
}

export function resetCombos(): void {
  combos = {}
}

export function setDataSourceLabel(label: string): void {
  dataSourceLabel = label
}

/** Step 2's period picker is a single shared control, not one per index — these two
 * helpers keep that invariant: every selected index's entry in state.periods always
 * holds an identical list. getCommonPeriods reads whichever selected index has a
 * non-empty list (they're always kept in sync, so any one of them represents "the"
 * list); applyCommonPeriods writes a fresh copy of a list to every selected index. */
export function getCommonPeriods(): Period[] {
  for (const nm of state.selectedIndices) {
    if (state.periods[nm]?.length) return state.periods[nm]
  }
  return []
}
export function applyCommonPeriods(list: Period[]): void {
  state.selectedIndices.forEach(nm => { state.periods[nm] = list.map(p => ({ ...p })) })
}
