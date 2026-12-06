// Source Info tab: one line per series plus the data period, from content/source-info.ts.
import { colorOf } from '../../state/store'
import { escapeHtml } from '../../engine/format'
import { SOURCE_LINES, SOURCE_PERIOD } from '../../content/source-info'

export function renderSourceInfoTab(): void {
  const el = document.getElementById('tab-sourceinfo')
  if (!el) return
  const items = SOURCE_LINES.map(s => {
    const link = s.url
      ? ` (<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.url)}</a>)`
      : ''
    return `<li><span style="color:${colorOf[s.name] || 'var(--accent)'}">●</span> <strong>${escapeHtml(s.name)}:</strong> ${escapeHtml(s.text)}${link}${s.after ? escapeHtml(s.after) : ''}</li>`
  }).join('')
  el.innerHTML = `
    <div class="card">
      <h3>Source information</h3>
      <ul class="source-lines">${items}</ul>
      <p class="source-period">${escapeHtml(SOURCE_PERIOD)}</p>
    </div>`

  /* PREVIOUS VERSION (not shown): per-series cards with source/type/currency/date range,
     an intro card, a combination card and a disclaimer line. The matching text is
     commented out in content/source-info.ts.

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

  function dataRange(name: string): string {
    if (!INDEX_NAMES.includes(name)) return 'Not in the embedded data'
    const b = seriesValidBounds(name)
    if (b.first < 0) return 'No data'
    return `${fmtDateShort(DB.dates[b.first])} to ${fmtDateShort(DB.dates[b.last])}`
  }
  */
}
