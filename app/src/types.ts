// Shared type definitions for the app. Authored from the exact shapes already
// in use in main.ts (not guessed) — see Phase 2 step 2.1 of the rebuild plan.

export interface IndexDatabase {
  dates: number[]
  dateStrs: string[]
  cols: Record<string, Float64Array>
}

/** Per-series metadata from an optional catalogue file (Name/Category/Start-date/
 * Benchmark columns), keyed by series name — see data/parse.ts's parseCatalogueRows/
 * applyCatalogueStartDates. `startTs` has already been used to NaN out any data
 * before it by the time this is stored; it's kept here only for display (e.g. the
 * Index Screener's declared-vs-actual start date). `benchmark` names the series this
 * one tracks (e.g. an index fund/ETF declaring its underlying index) — null if this
 * series isn't a tracked scheme, or the column was absent — consumed by the Tracking
 * Error tab. A series with no catalogue match gets category 'Uncategorized', startTs
 * null, benchmark null. */
export interface CatalogueEntry {
  category: string
  startTs: number | null
  benchmark: string | null
}

export type PeriodUnit = 'years' | 'months' | 'days'

export interface Period {
  n: number
  unit: PeriodUnit
}

export interface RollingWindow {
  i: number
  j: number
  startTs: number
  endTs: number
  startVal: number
  endVal: number
  abs: number
  cagr: number
}

/** A single {abs, cagr} pair without the window index metadata — used for
 * comparator/negative-comparator/FD-index windows in ResultEntry. */
export interface AbsCagrPair {
  abs: number
  cagr: number
}

export interface NegRow {
  window: RollingWindow
  negComp: AbsCagrPair
  diffAbs: number
  diffCagr: number
}

/** Full output of computeAnalysisStats() — main.ts current lines 643-660. */
export interface AnalysisEntry {
  totalObservations: number
  avgAbs: number
  bestAbs: number; bestCagr: number; bestFromTs: number | null; bestToTs: number | null
  worstAbs: number; worstCagr: number; worstFromTs: number | null; worstToTs: number | null
  avgCagr: number; maxCagr: number; minCagr: number; stdCagr: number
  riskAdjReturn: number
  downsideDevVsComp: number; sortinoVsComp: number
  downsideDevVsCompActual: number; sortinoVsCompActual: number
  correlVsComp: number
  classicalStdDev: number
  downsideDevVsFd: number; sortinoVsFd: number; effectiveFdRate: number
  fdHitCount: number; fdHitPct: number
  expHitCount: number; expHitPct: number
  outCount: number; outPct: number; outAvgMag: number
  underCount: number; underPct: number; underAvgMag: number
  stressSampleSize: number
  stressAvgIdxReturn: number; stressAvgNegCompReturn: number
  stressOutCount: number; stressOutPct: number; stressOutAvgMag: number
  stressUnderCount: number; stressUnderPct: number; stressUnderAvgMag: number
}

/** One entry of state.results.byIndexPeriod — the input to computeAnalysisStats(),
 * plus the `.analysis` field it attaches. main.ts current lines 1388-1395. */
export interface ResultEntry {
  name: string
  n: number
  unit: PeriodUnit
  label: string
  windows: RollingWindow[]
  compWindows: AbsCagrPair[]
  negWindowsAll: AbsCagrPair[]
  fdWindowsAll: AbsCagrPair[] | null
  diffAbs: number[]
  diffCagr: number[]
  negRows: NegRow[]
  analysis: AnalysisEntry
}

export interface DrawdownRow {
  idx: number
  date: number
  value: number
  peak: number
  dd: number
}

export interface DrawdownEpisode {
  peakIdx: number
  peakVal: number
  peakDate: number
  troughIdx: number
  troughVal: number
  troughDD: number
  troughDate: number
  recoveryIdx: number | null
  recoveryDate: number | null
}

export interface DrawdownResult {
  rows: DrawdownRow[]
  episodes: DrawdownEpisode[]
}

export interface AnalysisResults {
  byIndexPeriod: ResultEntry[]
  drawdowns: Record<string, DrawdownResult>
}

/** Fixed-weight combo index definition — name -> fraction, as built by the
 * combo-builder UI and consumed by buildComboSeries(). */
export type ComboConfig = Record<string, number>

/** combos[name] — main.ts current line 769. */
export interface ComboEntry {
  weights: ComboConfig
  series: Float64Array
}


/** The app's core setup/results state — matches the `state` object,
 * main.ts current lines 666-673. */
export interface AppState {
  selectedIndices: Set<string>
  periods: Record<string, Period[]>
  rangeFromIdx: number | null
  rangeToIdx: number | null
  compIndex: string | null
  negIndex: string | null
  fdRate: number
  expRate: number
  fdIndexName: string
  fdSourceLabel: string
  investmentAmount: number
  results: AnalysisResults | null
}
