// App-wide dark/light theme. CSS panel/text/border colors are handled entirely by
// style.css's :root / :root[data-theme="light"] variable blocks — this module exists
// only for the JS-side (Chart.js) color constants that duplicate those same values as
// literal hex strings, since Chart.js configs can't read CSS custom properties. Kept as
// a plain parallel DARK/LIGHT table (not a getComputedStyle() read-through) because
// several call sites append an alpha suffix directly to the hex string (e.g.
// colorOf[name]+'22'), which only works with a plain #RRGGBB value.
export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'factorIndices.theme.v1'

const DARK = {
  bg: '#0E1015', panel: '#171A21', panelAlt: '#1D212B', panelHi: '#242938',
  border: '#2A2F3B', borderSoft: '#20242E',
  text: '#E9E7DF', dim: '#8A8F9C', faint: '#5B606C',
  accent: '#C9A54A', accentSoft: '#C9A54A22',
  blue: '#5B8DEF', pos: '#4FAE8C', neg: '#E0645A', violet: '#9B7EDE',
  gridColor: '#20242E', legendColor: '#E9E7DF', tickColor: '#8A8F9C',
}
const LIGHT = {
  bg: '#F5F3EE', panel: '#FFFFFF', panelAlt: '#F1EFE8', panelHi: '#E9E5DA',
  border: '#D8D3C6', borderSoft: '#E3DFD3',
  text: '#1E1C16', dim: '#6B6656', faint: '#9B9584',
  accent: '#9C7A2E', accentSoft: '#9C7A2E22',
  blue: '#3E6FD1', pos: '#1F8F6B', neg: '#C43F35', violet: '#7A5CC0',
  gridColor: '#E3DFD3', legendColor: '#1E1C16', tickColor: '#6B6656',
}

let theme: Theme = 'light'
let onThemeChange: () => void = () => {}

export function getTheme(): Theme { return theme }

export function themeColors() { return theme === 'dark' ? DARK : LIGHT }

export function setThemeChangeHandler(fn: () => void): void { onThemeChange = fn }

function applyTheme(next: Theme): void {
  theme = next
  document.documentElement.setAttribute('data-theme', next)
}

/** Call once at bootstrap, before the first render. Restores the saved theme (default
 * 'light' for anyone who's never toggled) — does not fire onThemeChange. */
export function initTheme(): void {
  let saved: string | null = null
  try { saved = localStorage.getItem(STORAGE_KEY) } catch { /* private browsing/quota — non-fatal, default applies */ }
  applyTheme(saved === 'dark' ? 'dark' : 'light')
}

export function toggleTheme(): void {
  applyTheme(theme === 'dark' ? 'light' : 'dark')
  try { localStorage.setItem(STORAGE_KEY, theme) } catch { /* non-fatal, same silent-fail pattern as persistence.ts */ }
  onThemeChange()
}
