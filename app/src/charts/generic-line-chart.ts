// Shared Chart.js axis/legend scaffolding — the scales/plugins block repeated
// (with small per-chart variations) across every line chart in the app. See
// Phase 4 of the rebuild plan (documentation/review-the-code-and-partitioned-manatee.md).
import { num, inr } from '../engine/format'
import { themeColors } from '../ui/shared/theme'

export type YAxisFormat = 'pct' | 'currency-inr' | 'num'

export interface AxisScalesAndLegendOptions {
  /** Y-axis tick format. Default 'pct'. */
  yFormat?: YAxisFormat
  /** Whether the x-axis gridlines are visible. Default false (hidden — the common case). */
  xGridVisible?: boolean
  /** X-axis tick cap. Default 10; pass null to omit the cap entirely (the Summary tab's chart does this). */
  xMaxTicksLimit?: number | null
  /** Legend label font size. Default 12. */
  legendFontSize?: number
}

const TICK_FONT = { family: 'IBM Plex Mono', size: 10 }

function yTickCallback(format: YAxisFormat): (v: number) => string {
  if (format === 'currency-inr') return v => inr(v)
  if (format === 'num') return v => num(v, 0)
  return v => (v * 100).toFixed(0) + '%'
}

/** Return shape kept as a plain structural type (not Chart.js's own `ChartOptions`,
 * whose scale/tick generics are too strict for a shared builder like this to satisfy
 * cleanly) — every consumer is a `@ts-nocheck` UI module that spreads this straight
 * into a real Chart.js config, where the untyped shape is exactly what Chart.js expects. */
export interface AxisScalesAndLegend {
  scales: {
    x: { ticks: Record<string, unknown>; grid: Record<string, unknown> }
    y: { ticks: Record<string, unknown>; grid: Record<string, unknown> }
  }
  plugins: { legend: { labels: { color: string; font: { family: string; size: number } } } }
}

/** Builds the `{scales, plugins}` block shared by every line/bar chart in the app.
 * Callers spread this into their own `options`, adding any chart-specific extras
 * (zoom, custom legend `generateLabels`, etc.) on top — those stay local, since
 * they're real per-chart logic, not boilerplate. */
export function axisScalesAndLegend(opts: AxisScalesAndLegendOptions = {}): AxisScalesAndLegend {
  const { tickColor, gridColor, legendColor } = themeColors()
  const yFormat = opts.yFormat ?? 'pct'
  const xMaxTicksLimit = opts.xMaxTicksLimit === undefined ? 10 : opts.xMaxTicksLimit
  const xTicks: Record<string, unknown> = { color: tickColor, font: TICK_FONT }
  if (xMaxTicksLimit !== null) xTicks.maxTicksLimit = xMaxTicksLimit
  return {
    scales: {
      x: { ticks: xTicks, grid: opts.xGridVisible ? { color: gridColor } : { display: false } },
      y: { ticks: { color: tickColor, callback: yTickCallback(yFormat), font: TICK_FONT }, grid: { color: gridColor } },
    },
    plugins: {
      legend: { labels: { color: legendColor, font: { family: 'Inter', size: opts.legendFontSize ?? 12 } } },
    },
  }
}
