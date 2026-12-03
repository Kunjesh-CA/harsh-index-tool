// Shared table-building helpers. Two genuinely separate concerns, per Phase 4
// of the rebuild plan:
//  - renderTableHTML: the identical <thead>/<tbody> string-building shape used
//    by the simple, non-sortable tables (rolling/diff/negdiff/drawdown-daily/
//    glide-robustness). Column definitions supply the FULL cell markup
//    (including any class attribute), so every table's existing per-cell
//    styling is preserved exactly — only the head/body scaffolding is shared.
//  - toggleSort/sortArrow: the {key, dir} sort-state toggle logic duplicated
//    identically across drawdown-tab/screener/summary-tab's sortable headers.
//    Each tab's actual header/row HTML (colspan groups, checkboxes, help
//    icons) stays bespoke — only this piece was truly identical.

export interface TableColumn<T> {
  label: string
  /** Returns the complete `<td ...>...</td>` markup for this column/row — not
   * just the inner text — so callers keep full control over cell classes. */
  renderCell: (row: T, index: number) => string
}

export interface RenderTableOptions {
  /** Shown as a single colspan row instead of the body when `rows` is empty. */
  emptyMessage?: string
}

export function renderTableHTML<T>(columns: TableColumn<T>[], rows: T[], opts: RenderTableOptions = {}): string {
  const headHtml = columns.map(c => `<th>${c.label}</th>`).join('')
  const bodyHtml = (rows.length === 0 && opts.emptyMessage)
    ? `<tr><td colspan="${columns.length}" class="empty-note">${opts.emptyMessage}</td></tr>`
    : rows.map((row, i) => `<tr>${columns.map(c => c.renderCell(row, i)).join('')}</tr>`).join('')
  return `<thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody>`
}

export interface SortState<K extends string> {
  key: K | null
  dir: 1 | -1
}

/** Toggles direction on a repeat click of the same column, otherwise selects
 * the new column at `defaultDir` (most tables default to 1; the screener
 * defaults numeric columns to -1 so the "top" values sort in first — pass
 * that in explicitly rather than hard-coding one default here). */
export function toggleSort<K extends string>(sort: SortState<K>, key: K, defaultDir: 1 | -1 = 1): SortState<K> {
  return sort.key === key ? { key, dir: (sort.dir * -1) as 1 | -1 } : { key, dir: defaultDir }
}

export function sortArrow<K extends string>(sort: SortState<K>, key: K): string {
  return sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''
}
