// NAV dump for the setup screen's "⬇ NAV data" download: one row per date, one column per
// series (indices, combinations and glides alike). Pure, so it is unit-tested; the Excel
// writing lives in ui/shared/export-data.ts.

/** Excel's serial day number for a UTC midnight timestamp (1900 date system). */
export function excelSerial(ts: number): number {
  return ts / 86400000 + 25569
}

export interface NavDump {
  header: string[]          // 'Date', then the series names
  rows: (number | null)[][] // [excel date serial, value or null per series]
}

/** Dates run from the earliest first value to the latest last value across the series;
 * a date where no series has a value is left out. Missing values are null. */
export function navDump(names: string[], dates: number[], getSeries: (name: string) => ArrayLike<number> | undefined): NavDump {
  const cols = names.map(n => getSeries(n) ?? [])
  const has = (s: ArrayLike<number>, i: number) => i < s.length && !Number.isNaN(s[i])
  let first = -1, last = -1
  for (let i = 0; i < dates.length; i++) {
    if (cols.some(s => has(s, i))) { if (first < 0) first = i; last = i }
  }
  const rows: (number | null)[][] = []
  if (first >= 0) {
    for (let i = first; i <= last; i++) {
      if (!cols.some(s => has(s, i))) continue
      rows.push([excelSerial(dates[i]), ...cols.map(s => has(s, i) ? s[i] : null)])
    }
  }
  return { header: ['Date', ...names], rows }
}
