// @ts-nocheck
// The Summary tab's "Analysis table" as an Excel sheet laid out like the screen: title and
// subtitle, metric-group headers merged across their columns, one shaded row per period,
// green/red values. Numbers stay numbers (% formatted 0.00%); the ₹ amount and the window
// dates that the screen shows inside a cell get their own columns, so Excel can sort/sum.
// Cell styles (.s) are written by xlsx-js-style; plain SheetJS ignores them and still
// writes the values, number formats, merges and widths.
import * as XLSX from 'xlsx-js-style'
import { state, colorOf } from '../../state/store'
import { fmtDateShort, cagrYears } from '../../engine/dates'
import { summaryLayout, summarySubtitle, resolveColLabel } from '../tabs/summary-tab'

// Light-theme colours from style.css, so the file reads well when printed.
const C = { accent: '9C7A2E', head: 'E9E5DA', border: 'D8D3C6', pos: '1F8F6B', neg: 'C43F35', dim: '6B6656', text: '1E1C16' }
const PCT = '0.00%', PCT1 = '0.0%', RATIO = '0.00', INR = '"₹"#,##0', COUNT = '0'

const thin = { style: 'thin', color: { rgb: C.border } }
const medium = { style: 'medium', color: { rgb: C.accent } }
const box = (rightEdge = false) => ({ top: thin, bottom: thin, left: thin, right: rightEdge ? medium : thin })

/** '#RRGGBB' or 'hsl(h,s%,l%)' → 'RRGGBB' (Excel colours are hex). */
function toHex(css) {
  if (!css) return C.text
  if (css.startsWith('#')) return css.slice(1, 7).toUpperCase()
  const m = css.match(/hsl\((\d+(?:\.\d+)?),\s*(\d+)%,\s*(\d+)%\)/)
  if (!m) return C.text
  const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q
  const ch = (t) => { t = (t + 1) % 1; const v = t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p; return Math.round(v * 255).toString(16).padStart(2, '0') }
  return (ch(h + 1/3) + ch(h) + ch(h - 1/3)).toUpperCase()
}

const ok = (v) => v !== undefined && v !== null && !isNaN(v)
const worstDD = (name) => { const dd = state.results.drawdowns[name]; return dd && dd.rows.length ? Math.min(...dd.rows.map(x => x.dd)) : NaN }

/** The sub-columns one metric expands into, each with how to read its value from a row. */
function subColumns(col) {
  const label = resolveColLabel(col)
  const signed = (v) => ok(v) ? (v >= 0 ? C.pos : C.neg) : null
  if (col.fmt === 'countpct') return [
    { head: `${label} — count`, fmt: COUNT, value: r => r.analysis[col.countKey], width: 12 },
    { head: `${label} — %`, fmt: PCT1, value: r => ok(r.analysis[col.pctKey]) ? r.analysis[col.pctKey] / 100 : NaN, width: 12 },
  ]
  if (col.key === 'maxDD') return [
    { head: label, fmt: PCT, value: r => worstDD(r.name), color: () => C.neg, width: 14 },
    { head: `${label} (₹)`, fmt: INR, value: r => ok(worstDD(r.name)) ? state.investmentAmount * (1 + worstDD(r.name)) : NaN, color: () => C.neg, width: 14 },
  ]
  if (col.fmt === 'pctdaterange') return [
    { head: label, fmt: PCT, value: r => r.analysis[col.key], color: signed, width: 14 },
    { head: `${label} (₹)`, fmt: INR, value: r => ok(r.analysis[col.key]) && ok(r.analysis[col.absKey]) ? state.investmentAmount * (1 + r.analysis[col.absKey]) : NaN, color: signed, signOf: r => r.analysis[col.key], width: 14 },
    { head: `${label} — window`, text: true, value: r => {
        const a = r.analysis, from = a[col.fromKey], to = a[col.toKey]
        return ok(a[col.key]) && from && to ? `${fmtDateShort(from)} to ${fmtDateShort(to)}` : '—'
      }, width: 22 },
  ]
  if (col.key === 'avgCagr') return [
    { head: label, fmt: PCT, value: r => r.analysis.avgCagr, color: signed, width: 14 },
    { head: `${label} (₹)`, fmt: INR, value: r => ok(r.analysis.avgCagr) ? state.investmentAmount * Math.pow(1 + r.analysis.avgCagr, cagrYears(r.n, r.unit)) : NaN, color: signed, signOf: r => r.analysis.avgCagr, width: 14 },
  ]
  if (col.fmt === 'ratio') return [{ head: label, fmt: RATIO, value: r => r.analysis[col.key], color: signed, width: 14 }]
  if (col.fmt === 'count') return [{ head: label, fmt: COUNT, value: r => r.analysis[col.key], width: 12 }]
  return [{ head: label, fmt: PCT, value: r => r.analysis[col.key], color: signed, width: 14 }]
}

/** Builds the sheet. visibleOnly: only the column groups shown on screen. */
export function buildSummarySheet({ visibleOnly }) {
  const { groups, periods } = summaryLayout({ visibleOnly })
  const cols = [] // { sub, groupIdx, lastInGroup }
  groups.forEach((g, gi) => {
    const subs = g.cols.flatMap(subColumns)
    subs.forEach((sub, si) => cols.push({ sub, groupIdx: gi, lastInGroup: si === subs.length - 1 }))
  })
  const width = 1 + cols.length
  const ws = {}
  const merges = []
  let r = 0
  const put = (row, c, cell) => { ws[XLSX.utils.encode_cell({ r: row, c })] = cell }

  // Title and subtitle
  put(r, 0, { t: 's', v: 'Analysis table', s: { font: { bold: true, sz: 14, color: { rgb: C.text } } } }); r++
  put(r, 0, { t: 's', v: summarySubtitle(), s: { font: { italic: true, sz: 9, color: { rgb: C.dim } }, alignment: { wrapText: true, vertical: 'top' } } })
  merges.push({ s: { r, c: 0 }, e: { r, c: width - 1 } }); r++
  r++ // blank line

  // Header row 1: metric groups, merged across their columns
  const headStyle = (rightEdge) => ({ font: { bold: true, color: { rgb: C.accent } }, fill: { fgColor: { rgb: C.head } }, border: box(rightEdge), alignment: { horizontal: 'center', vertical: 'center', wrapText: true } })
  const groupRow = r, metricRow = r + 1
  put(groupRow, 0, { t: 's', v: 'Index', s: headStyle(true) })
  put(metricRow, 0, { t: 's', v: '', s: headStyle(true) })
  merges.push({ s: { r: groupRow, c: 0 }, e: { r: metricRow, c: 0 } })
  let c = 1
  groups.forEach((g, gi) => {
    const span = cols.filter(x => x.groupIdx === gi).length
    for (let k = 0; k < span; k++) put(groupRow, c + k, { t: 's', v: k === 0 ? g.group.toUpperCase() : '', s: headStyle(k === span - 1) })
    if (span > 1) merges.push({ s: { r: groupRow, c }, e: { r: groupRow, c: c + span - 1 } })
    c += span
  })
  // Header row 2: metric labels
  cols.forEach((x, i) => put(metricRow, 1 + i, { t: 's', v: x.sub.head, s: { font: { bold: true, color: { rgb: C.text } }, fill: { fgColor: { rgb: C.head } }, border: box(x.lastInGroup), alignment: { horizontal: 'center', vertical: 'center', wrapText: true } } }))
  r = metricRow + 1

  // Body: a shaded row per period, then its index rows
  for (const p of periods) {
    for (let k = 0; k < width; k++) put(r, k, { t: 's', v: k === 0 ? `${p.label} — n = ${p.nObs.toLocaleString('en-IN')} observations${p.note}`.toUpperCase() : '', s: { font: { bold: true, color: { rgb: C.accent } }, fill: { fgColor: { rgb: C.head } }, border: { top: thin, bottom: thin } } })
    merges.push({ s: { r, c: 0 }, e: { r, c: width - 1 } })
    r++
    for (const row of p.rows) {
      put(r, 0, { t: 's', v: row.name, s: { font: { bold: true, color: { rgb: toHex(colorOf[row.name]) } }, border: box(true) } })
      cols.forEach((x, i) => {
        const sub = x.sub
        const v = sub.value(row)
        const style = { border: box(x.lastInGroup), alignment: { horizontal: sub.text ? 'center' : 'right' } }
        if (sub.text) { put(r, 1 + i, { t: 's', v, s: { ...style, font: { sz: 9, color: { rgb: C.dim } } } }); return }
        if (!ok(v)) { put(r, 1 + i, { t: 's', v: '—', s: { ...style, alignment: { horizontal: 'center' }, font: { color: { rgb: C.dim } } } }); return }
        const color = sub.color ? sub.color(sub.signOf ? sub.signOf(row) : v) : null
        put(r, 1 + i, { t: 'n', v, z: sub.fmt, s: { ...style, numFmt: sub.fmt, font: { color: { rgb: color || C.text } } } })
      })
      r++
    }
  }

  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(r - 1, 0), c: width - 1 } })
  ws['!merges'] = merges
  ws['!cols'] = [{ wch: 34 }, ...cols.map(x => ({ wch: x.sub.width }))]
  ws['!rows'] = []
  ws['!rows'][1] = { hpt: 42 }      // subtitle, wrapped
  ws['!rows'][metricRow] = { hpt: 58 } // metric labels, wrapped
  return ws
}

/** The Summary card's "⬇ Excel" button: the visible column groups, in the on-screen order. */
export function downloadSummaryExcel() {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, buildSummarySheet({ visibleOnly: true }), 'Analysis Summary')
  XLSX.writeFile(wb, `HarshRoongta_IndexResearch_Summary_${new Date().toISOString().slice(0, 10)}.xlsx`)
}
