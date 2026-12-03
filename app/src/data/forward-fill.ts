// Centralized gap-fill for raw index price columns, applied once at data-load time
// (see state/store.ts's setDatabase) so every downstream consumer -- combo/blended-index
// math, rolling returns, drawdown, glide STP simulations, screener stats, UI tables and
// exports -- sees a plain carried-forward value instead of NaN for any interior gap, with
// no per-consumer special-casing. Fully silent: a filled value is indistinguishable from
// a real observation everywhere it's read.
export function forwardFillGaps(cols: Record<string, Float64Array>): void {
  for (const name of Object.keys(cols)) {
    const s = cols[name]
    let first = -1
    for (let i = 0; i < s.length; i++) { if (!isNaN(s[i])) { first = i; break } }
    if (first === -1) continue // all-NaN column: nothing to anchor a fill to
    let last = -1
    for (let i = s.length - 1; i >= 0; i--) { if (!isNaN(s[i])) { last = i; break } }
    for (let i = first + 1; i <= last; i++) {
      if (isNaN(s[i])) s[i] = s[i - 1]
    }
  }
}
