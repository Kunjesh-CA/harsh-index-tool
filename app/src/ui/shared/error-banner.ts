// Minimal, reusable on-screen message banner — a small, deliberate slice of
// the eventual Phase 7 error-handling work, pulled forward because Phase 9
// Part 2's file load/save feedback needs something better than alert().
// One fixed-position, dismissible div, reused across calls rather than
// stacking multiple banners (kept simple: last message wins).
import { themeColors, getTheme } from './theme'

export type BannerSeverity = 'info' | 'warn' | 'error'

const BANNER_ID = 'app-error-banner'

function bannerColors(): Record<BannerSeverity, { bg: string, border: string, text: string }> {
  const { panelAlt, blue, accent, neg, text } = themeColors()
  return {
    info: { bg: panelAlt, border: blue, text },
    warn: { bg: panelAlt, border: accent, text },
    error: { bg: panelAlt, border: neg, text },
  }
}

function getOrCreateBannerEl(): HTMLDivElement {
  let el = document.getElementById(BANNER_ID) as HTMLDivElement | null
  if (el) return el
  el = document.createElement('div')
  el.id = BANNER_ID
  el.style.position = 'fixed'
  el.style.top = '18px'
  el.style.left = '50%'
  el.style.transform = 'translateX(-50%)'
  el.style.zIndex = '9999'
  el.style.maxWidth = '640px'
  el.style.minWidth = '280px'
  el.style.padding = '12px 16px'
  el.style.borderRadius = '10px'
  el.style.fontFamily = "'Inter', sans-serif"
  el.style.fontSize = '13px'
  el.style.lineHeight = '1.5'
  el.style.display = 'none'
  document.body.appendChild(el)
  return el
}

export function showBanner(message: string, severity: BannerSeverity = 'info'): void {
  const el = getOrCreateBannerEl()
  el.style.boxShadow = getTheme() === 'light' ? '0 8px 24px rgba(0,0,0,.15)' : '0 8px 24px rgba(0,0,0,.35)'
  const c = bannerColors()[severity]
  el.style.background = c.bg
  el.style.border = `1px solid ${c.border}`
  el.style.color = c.text
  el.style.display = 'flex'
  el.style.alignItems = 'flex-start'
  el.style.gap = '12px'
  el.innerHTML = ''

  const textSpan = document.createElement('span')
  textSpan.style.whiteSpace = 'pre-line'
  textSpan.style.flex = '1'
  textSpan.textContent = message
  el.appendChild(textSpan)

  const closeBtn = document.createElement('button')
  closeBtn.textContent = '✕'
  closeBtn.setAttribute('aria-label', 'Dismiss')
  closeBtn.style.background = 'none'
  closeBtn.style.border = 'none'
  closeBtn.style.color = c.text
  closeBtn.style.cursor = 'pointer'
  closeBtn.style.fontSize = '13px'
  closeBtn.style.padding = '0'
  closeBtn.onclick = clearBanner
  el.appendChild(closeBtn)
}

export function clearBanner(): void {
  const el = document.getElementById(BANNER_ID) as HTMLDivElement | null
  if (el) el.style.display = 'none'
}
