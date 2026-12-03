// Shared scaffolding for the two near-identical bar-diff charts (Comparative
// Diff tab, Negative-Return Diff tab). See Phase 4 of the rebuild plan.
import { Chart } from 'chart.js'
import { charts, destroyChart } from './chart-registry'
import { axisScalesAndLegend } from './generic-line-chart'
import { themeColors } from '../ui/shared/theme'

export interface BarDataset {
  label: string
  data: number[]
  backgroundColor: string | string[]
  borderWidth?: number
}

/** A single series colored per-bar by sign — green for a positive value, red for
 * negative (used by the Comparative Diff tab's one-dataset chart). */
export function signColoredBarDataset(label: string, data: number[]): BarDataset {
  const { pos, neg } = themeColors()
  return { label, data, backgroundColor: data.map(v => (v >= 0 ? pos + '99' : neg + '99')), borderWidth: 0 }
}

/** Destroys any existing chart under `chartKey` and draws a fresh pct-axis bar
 * chart into `canvasId`. Shared by drawDiffSelection and drawNegSelection. */
export function drawDiffBarChart(canvasId: string, chartKey: string, labels: string[], datasets: BarDataset[]): void {
  destroyChart(chartKey)
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement
  charts[chartKey] = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: { responsive: true, maintainAspectRatio: false, ...axisScalesAndLegend({ yFormat: 'pct' }) },
  })
}
