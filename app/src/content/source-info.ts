// ============================================================================
// SOURCE INFO TAB: EDITABLE TEXT
// ----------------------------------------------------------------------------
// Edit the wording below, then run `npm run publish`. The tab shows one line per
// series (SOURCE_LINES) followed by the data period note (SOURCE_PERIOD).
// A `url` is optional; when present it is shown as a clickable link.
// ============================================================================

export interface SourceLine {
  name: string
  text: string
  url?: string
  /** Text shown after the link, if any. */
  after?: string
}

export const SOURCE_LINES: SourceLine[] = [
  {
    name: 'Nifty 50 TRI',
    text: 'Daily index values from NSE Indices',
    url: 'https://www.niftyindices.com/reports/historical-data',
  },
  {
    name: 'Gold',
    text: 'Daily gold prices from IBJA',
    url: 'https://www.ibjarates.com',
  },
  {
    name: 'S&P 500 TRI',
    text: 'Daily USD values from Investing.com, converted to INR at the RBI reference rate',
  },
  {
    name: 'HDFC Liquid Fund',
    text: 'Used as a proxy for fixed deposits. Regular Plan NAV from 17 Oct 2000; earlier data back-calculated using RBI 1-year FD rates',
  },
]

export const SOURCE_PERIOD = 'Data period: 30 Jun 1999 – 25 Nov 2026. All calculations done in-house.'

// ----------------------------------------------------------------------------
// PREVIOUS VERSION (not shown): the per-series cards, intro, combination note
// and disclaimer. Kept commented out so they can be restored if needed.
// ----------------------------------------------------------------------------
// export interface SourceInfoEntry {
//   name: string
//   provider: string
//   type: string
//   currency: string
//   notes: string[]
// }
//
// export const SOURCE_INFO_INTRO =
//   'Where each data series in this tool comes from, and how it is built. All values are daily, ' +
//   'in Indian Rupees, and include reinvested income where the series is a total-return index or a fund NAV.'
//
// export const SOURCE_INFO: SourceInfoEntry[] = [
//   {
//     name: 'Nifty 50 TRI',
//     provider: 'NSE Indices Ltd. (niftyindices.com)',
//     type: 'Total Return Index (price + dividends reinvested)',
//     currency: 'INR',
//     notes: [
//       'Tracks the 50 largest and most liquid companies listed on the National Stock Exchange of India.',
//       'Total Return variant: dividends paid by constituents are treated as reinvested in the index.',
//       'This series starts latest (30 June 1999), so the default analysis date range begins there.',
//     ],
//   },
//   {
//     name: 'S&P 500 TRI',
//     provider: 'S&P Dow Jones Indices (S&P 500 Total Return) [VERIFY]',
//     type: 'Total Return Index (price + dividends reinvested)',
//     currency: 'INR (converted from USD) [VERIFY]',
//     notes: [
//       'Tracks 500 of the largest companies listed in the United States.',
//       'Converted from US Dollars into Indian Rupees using the daily USD/INR reference rate, so returns include currency movement. [VERIFY]',
//       'US market holidays differ from Indian ones; on days with no US value the previous value is carried forward.',
//     ],
//   },
//   {
//     name: 'Gold',
//     provider: 'Domestic gold price series [VERIFY source, e.g. IBJA / RBI]',
//     type: 'Spot price',
//     currency: 'INR',
//     notes: [
//       'Daily price of gold in India in Rupees. No income or storage cost is included.',
//     ],
//   },
//   {
//     name: 'HDFC Liquid Fund',
//     provider: 'HDFC Mutual Fund NAV, extended with an ICRA liquid index [VERIFY]',
//     type: 'Mutual fund NAV (growth option), back-filled with an index',
//     currency: 'INR',
//     notes: [
//       'Represents a typical liquid/cash-like investment.',
//       'Where actual fund NAV history is not available, the series is extended back using an ICRA liquid/money-market index. [VERIFY]',
//       'This is the longest series in the tool (from 1979); history before the other series begin is used only when it is analysed on its own.',
//     ],
//   },
// ]
//
// export const COMBO_NOTE =
//   'Equal Weight Combo (4 × 25%): a hypothetical portfolio holding 25% in each of the four series above, ' +
//   'rebalanced back to equal weights every day. It is not an investable product; it shows how a simple ' +
//   'diversified mix would have behaved. You can build your own combinations under "Edit setup".'
//
// export const SOURCE_DISCLAIMER =
//   'Data is provided for education and information only and is not investment advice. Past performance ' +
//   'does not guarantee future results. Index and price data are the property of their respective providers.'
