// Chart.js instance registry — cross-cutting infrastructure, not app data, so
// it doesn't belong in state/store.ts. main.ts current lines 117, 1406.
import type { Chart } from 'chart.js'

export const charts: Record<string, Chart> = {}

export function destroyChart(id: string): void {
  if (charts[id]) { charts[id].destroy(); delete charts[id] }
}
