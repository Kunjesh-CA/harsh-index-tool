// Source Info tab: one card per embedded series (text from content/source-info.ts).
import { colorOf } from '../../state/store'
import { escapeHtml } from '../../engine/format'
import { SOURCE_INFO, SOURCE_INFO_INTRO, SOURCE_PERIOD, COMBO_NOTE, SOURCE_DISCLAIMER } from '../../content/source-info'

export function renderSourceInfoTab(): void {
  const el = document.getElementById('tab-sourceinfo')
  if (!el) return
  const cards = SOURCE_INFO.map(s => {
    const link = s.sourceUrl
      ? ` (<a href="${escapeHtml(s.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.sourceUrl)}</a>)`
      : ''
    return `
    <div class="card source-card">
      <h3><span style="color:${colorOf[s.name] || 'var(--accent)'}">●</span> ${escapeHtml(s.name)}</h3>
      <dl class="source-meta">
        <dt>Source</dt><dd>${escapeHtml(s.provider)}${link}</dd>
        <dt>Type</dt><dd>${escapeHtml(s.type)}</dd>
        <dt>Currency</dt><dd>${escapeHtml(s.currency)}</dd>
      </dl>
      <ul class="source-notes">${s.notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
    </div>`
  }).join('')
  el.innerHTML = `
    <div class="card">
      <h3>Source information</h3>
      <div class="sub" style="margin-bottom:0;">${escapeHtml(SOURCE_INFO_INTRO)}</div>
      <p class="source-period">${escapeHtml(SOURCE_PERIOD)}</p>
    </div>
    <div class="source-grid">${cards}</div>
    <div class="card">
      <h3>Combination</h3>
      <div class="sub" style="margin-bottom:0;">${escapeHtml(COMBO_NOTE)}</div>
    </div>
    <p class="range-note" style="margin:0 4px 20px;">${escapeHtml(SOURCE_DISCLAIMER)}</p>`
}
