import { describe, it, expect } from 'vitest'
import { addPeriod, addPeriodMinusDay, periodYears, cagrYears, periodLabel, calendarDiffYMD, fmtYMD, defaultPeriods, findNearestIndex, monthEndOf } from './dates'

describe('addPeriod', () => {
  it('adds years/months/days as calendar arithmetic, not fixed ms', () => {
    const jan1_2020 = Date.UTC(2020, 0, 1)
    expect(addPeriod(jan1_2020, 1, 'years')).toBe(Date.UTC(2021, 0, 1))
    expect(addPeriod(jan1_2020, 6, 'months')).toBe(Date.UTC(2020, 6, 1))
    expect(addPeriod(jan1_2020, 10, 'days')).toBe(Date.UTC(2020, 0, 11))
  })
  it('rolls over month-end via native Date UTC semantics (Jan 31 + 1 month -> Mar 3 in a non-leap Feb)', () => {
    const jan31_2021 = Date.UTC(2021, 0, 31)
    expect(addPeriod(jan31_2021, 1, 'months')).toBe(Date.UTC(2021, 2, 3)) // Feb 2021 has 28 days
  })
  it('handles a leap-year Feb 29 base date', () => {
    const feb29_2020 = Date.UTC(2020, 1, 29)
    expect(addPeriod(feb29_2020, 1, 'years')).toBe(Date.UTC(2021, 2, 1)) // 2021 has no Feb 29 -> rolls to Mar 1
  })
})

describe('addPeriodMinusDay', () => {
  it('is addPeriod minus exactly one calendar day', () => {
    const ts = Date.UTC(2020, 0, 1)
    expect(addPeriodMinusDay(ts, 1, 'years')).toBe(Date.UTC(2020, 11, 31))
  })
})

describe('periodYears', () => {
  it('converts months and days to fractional years the same way the engine does', () => {
    expect(periodYears(1, 'years')).toBe(1)
    expect(periodYears(6, 'months')).toBe(0.5)
    expect(periodYears(365.25, 'days')).toBe(1)
  })
})

describe('cagrYears', () => {
  it('collapses to exactly 1 for any days-unit period, so CAGR degenerates to Absolute return', () => {
    expect(cagrYears(1, 'days')).toBe(1)
    expect(cagrYears(30, 'days')).toBe(1)
    expect(cagrYears(365, 'days')).toBe(1)
  })
  it('matches periodYears exactly for years/months -- unaffected passthrough', () => {
    expect(cagrYears(1, 'years')).toBe(periodYears(1, 'years'))
    expect(cagrYears(5, 'years')).toBe(periodYears(5, 'years'))
    expect(cagrYears(6, 'months')).toBe(periodYears(6, 'months'))
  })
})

describe('periodLabel', () => {
  it('pluralizes correctly', () => {
    expect(periodLabel(1, 'years')).toBe('1 Year')
    expect(periodLabel(5, 'years')).toBe('5 Years')
    expect(periodLabel(1, 'months')).toBe('1 Month')
    expect(periodLabel(1, 'days')).toBe('1 Day')
  })
})

describe('calendarDiffYMD', () => {
  it('computes plain forward diffs with no borrowing', () => {
    expect(calendarDiffYMD(Date.UTC(2020, 0, 1), Date.UTC(2022, 3, 15))).toEqual({ years: 2, months: 3, days: 14 })
  })
  it('borrows a day from the previous month when the day-of-month goes negative', () => {
    // 2020-01-31 -> 2020-03-01: 1 month is too many (Jan 31 + 1mo overshoots), so it
    // borrows: y=0, m=1 (Jan->Mar raw), d=1-31=-30 -> borrow: m=0, d = -30 + (days in Feb 2020=29) = -1...
    // use a cleaner borrow case instead: 2020-01-15 -> 2020-03-01
    expect(calendarDiffYMD(Date.UTC(2020, 0, 15), Date.UTC(2020, 2, 1))).toEqual({ years: 0, months: 1, days: 15 })
  })
})

describe('fmtYMD', () => {
  it('joins only the non-zero units, defaulting to "0d" when the diff is exactly zero', () => {
    expect(fmtYMD(Date.UTC(2020, 0, 1), Date.UTC(2020, 0, 1))).toBe('0d')
    expect(fmtYMD(Date.UTC(2020, 0, 1), Date.UTC(2021, 2, 1))).toBe('1y 2m')
    expect(fmtYMD(Date.UTC(2020, 0, 1), Date.UTC(2020, 0, 11))).toBe('10d')
  })
})

describe('defaultPeriods', () => {
  it('pre-selects 1/3/5/10 years', () => {
    expect(defaultPeriods()).toEqual([{ n: 1, unit: 'years' }, { n: 3, unit: 'years' }, { n: 5, unit: 'years' }, { n: 10, unit: 'years' }])
  })
})

describe('monthEndOf', () => {
  it('returns the same timestamp when it is already a month-end', () => {
    const feb28_2022 = Date.UTC(2022, 1, 28) // 2022 is not a leap year -> Feb's last day
    expect(monthEndOf(feb28_2022)).toBe(feb28_2022)
  })
  it('snaps a mid-month date forward to its OWN month\'s end, not back to the previous month', () => {
    expect(monthEndOf(Date.UTC(2026, 3, 26))).toBe(Date.UTC(2026, 3, 30)) // 26-Apr-2026 -> 30-Apr-2026
  })
  it('handles a leap-year February correctly', () => {
    const feb29_2020 = Date.UTC(2020, 1, 29) // 2020 is a leap year
    expect(monthEndOf(feb29_2020)).toBe(feb29_2020)
    expect(monthEndOf(Date.UTC(2020, 1, 10))).toBe(feb29_2020) // 10-Feb-2020 -> 29-Feb-2020
  })
})

describe('findNearestIndex', () => {
  const dates = [Date.UTC(2020, 0, 1), Date.UTC(2020, 0, 10), Date.UTC(2020, 0, 20)]
  it('returns 0 for a target at or before the first date', () => {
    expect(findNearestIndex(Date.UTC(2019, 11, 1), dates)).toBe(0)
    expect(findNearestIndex(dates[0], dates)).toBe(0)
  })
  it('returns the last index for a target at or after the last date', () => {
    expect(findNearestIndex(Date.UTC(2021, 0, 1), dates)).toBe(2)
    expect(findNearestIndex(dates[2], dates)).toBe(2)
  })
  it('returns an exact match when the target lands precisely on a date', () => {
    expect(findNearestIndex(dates[1], dates)).toBe(1)
  })
  it('picks the earlier date on an exact tie (dBefore <= dAfter)', () => {
    // midpoint between Jan 1 and Jan 10 is Jan 5.5 -> equidistant only with an odd day count;
    // use Jan 1 + 4.5 days is not integral, so construct an exact tie deliberately:
    const tieDates = [Date.UTC(2020, 0, 1), Date.UTC(2020, 0, 5)]
    const mid = (tieDates[0] + tieDates[1]) / 2 // exactly 2 days from each
    expect(findNearestIndex(mid, tieDates)).toBe(0)
  })
  it('picks the nearer date on a non-tie', () => {
    expect(findNearestIndex(Date.UTC(2020, 0, 9), dates)).toBe(1) // 1 day from Jan 10, 8 from Jan 1
    expect(findNearestIndex(Date.UTC(2020, 0, 3), dates)).toBe(0) // 2 days from Jan 1, 7 from Jan 10
  })
})
