// Formatting/escaping helpers used across the app. main.ts current lines
// 140-142, 913-914, 2586.
export function pct(x: number | null | undefined, dp = 2): string {
  if (x === null || x === undefined || isNaN(x)) return '—'
  return (x * 100).toFixed(dp) + '%'
}
export function pctClass(x: number): string { return x >= 0 ? 'pos-txt' : 'neg-txt' }
export function num(x: number, dp = 2): string {
  return x.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })
}
export function inr(x: number): string {
  if (x === null || x === undefined || isNaN(x)) return '—'
  return '₹' + Math.round(x).toLocaleString('en-IN')
}

export function cssId(s: string): string { return s.replace(/[^a-z0-9]/gi, '_') }
export function cssEsc(s: string): string { return s.replace(/"/g, '\\"') }

const HTML_ESCAPE_MAP: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export function escapeHtml(s: string | null | undefined): string {
  return (s || '').replace(/[&<>"']/g, c => HTML_ESCAPE_MAP[c])
}
