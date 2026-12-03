// Shared Chart.js theming constants. main.ts current lines 49, 889-892.
import { themeColors } from '../ui/shared/theme'
// PALETTE (series/combo/glide identity colors) is deliberately theme-independent — these
// mid-brightness hues already read fine on both a near-black and a near-white background,
// unlike panel/text/border colors which must actually invert (see ui/shared/theme.ts).
export const PALETTE = [
  '#C9A54A', '#5B8DEF', '#4FAE8C', '#E0645A', '#9B7EDE', '#4FBEDE',
  '#DE9A4F', '#7EDE9B', '#DE4F9E', '#8FA8D6', '#D6A88F', '#A8D68F',
]

export function chartDefaults() {
  return { color: themeColors().dim, font: { family: 'IBM Plex Mono', size: 11 } }
}
export function seriesColorSet(n: number): string[] { return PALETTE.slice(0, n) }
