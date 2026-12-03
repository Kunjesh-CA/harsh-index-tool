// Source Info tab: one card per embedded series (text from content/source-info.ts),
// with the data's actual first/last dates read from the loaded series.
import { DB, INDEX_NAMES, colorOf } from '../../state/store'
import { escapeHtml } from '../../engine/format'
import { fmtDateShort } from '../../engine/dates'
import { seriesValidBounds } from '../../engine/series'
import { SOURCE_INFO, SOURCE_INFO_INTRO, COMBO_NOTE, SOURCE_DISCLAIMER } from '../../content/source-info'

function dataRange(name: string): string {
  if (!INDEX_NAMES.includes(name)) return 'Not in the embedded data'
  const b = seriesValidBounds(name)
  if (b.first < 0) return 'No data'
  return `${fmtDateShort(DB.dates[b.first])} to ${fmtDateShort(DB.dates[b.last])}`
}

export function renderSourceInfoTab(): void {
  const el = document.getElementById('tab-sourceinfo')
  if (!el) return
  const cards = SOURCE_INFO.map(s => `
    <div class="card source-card">
      <h3><span style="color:${colorOf[s.name] || 'var(--accent)'}">●</span> ${escapeHtml(s.name)}</h3>
      <dl class="source-meta">
        <dt>Source</dt><dd>${escapeHtml(s.provider)}</dd>
        <dt>Type</dt><dd>${escapeHtml(s.type)}</dd>
        <dt>Currency</dt><dd>${escapeHtml(s.currency)}</dd>
        <dt>Data from / to</dt><dd>${escapeHtml(dataRange(s.name))}</dd>
      </dl>
      <ul class="source-notes">${s.notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
    </div>`).join('')
  el.innerHTML = `
    <div class="card">
      <h3>Source information</h3>
      <div class="sub" style="margin-bottom:0;">${escapeHtml(SOURCE_INFO_INTRO)}</div>
    </div>
    <div class="source-grid">${cards}</div>
    <div class="card">
      <h3>Combination</h3>
      <div class="sub" style="margin-bottom:0;">${escapeHtml(COMBO_NOTE)}</div>
    </div>
    <p class="range-note" style="margin:0 4px 20px;">${escapeHtml(SOURCE_DISCLAIMER)}</p>`
}
