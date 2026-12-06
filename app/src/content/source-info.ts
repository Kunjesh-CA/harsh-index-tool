// ============================================================================
// SOURCE INFO TAB: EDITABLE TEXT
// ----------------------------------------------------------------------------
// Edit the wording below, then run `npm run publish`. Each entry's `name` must
// match the series name in the embedded data exactly (see scripts/build_data.py).
// `sourceUrl` is optional; when present it is shown as a clickable link after
// the source text.
// ============================================================================

export interface SourceInfoEntry {
  name: string
  /** The "Source" line of the box. */
  provider: string
  sourceUrl?: string
  type: string
  currency: string
  notes: string[]
}

export const SOURCE_INFO_INTRO =
  'Where each data series in this tool comes from, and how it is built. All values are daily, ' +
  'in Indian Rupees, and include reinvested income where the series is a total-return index or a fund NAV.'

export const SOURCE_PERIOD = 'Data period: 30 Jun 1999 – 25 Nov 2026. All calculations done in-house.'

export const SOURCE_INFO: SourceInfoEntry[] = [
  {
    name: 'Nifty 50 TRI',
    provider: 'Daily index values from NSE Indices',
    sourceUrl: 'https://www.niftyindices.com/reports/historical-data',
    type: 'Total Return Index (price + dividends reinvested)',
    currency: 'INR',
    notes: [
      'Tracks the 50 largest and most liquid companies listed on the National Stock Exchange of India.',
      'Total Return variant: dividends paid by constituents are treated as reinvested in the index.',
      'This series starts latest (30 June 1999), so the default analysis date range begins there.',
    ],
  },
  {
    name: 'S&P 500 TRI',
    provider: 'Daily USD values from Investing.com, converted to INR at the RBI reference rate',
    type: 'Total Return Index (price + dividends reinvested)',
    currency: 'INR (converted from USD)',
    notes: [
      'Tracks 500 of the largest companies listed in the United States.',
      'Because the series is converted into Indian Rupees, returns include the movement of the rupee against the dollar.',
      'US market holidays differ from Indian ones; on days with no US value the previous value is carried forward.',
    ],
  },
  {
    name: 'Gold',
    provider: 'Daily gold prices from IBJA',
    sourceUrl: 'https://www.ibjarates.com',
    type: 'Spot price',
    currency: 'INR',
    notes: [
      'Daily price of gold in India in Rupees. No income or storage cost is included.',
    ],
  },
  {
    name: 'HDFC Liquid Fund',
    provider: 'Used as a proxy for fixed deposits. Regular Plan NAV from 17 Oct 2000; earlier data back-calculated using RBI 1-year FD rates',
    type: 'Mutual fund NAV (Regular Plan), back-calculated before 17 Oct 2000',
    currency: 'INR',
    notes: [
      'Represents a fixed-deposit-like, low-risk investment.',
      'This is the longest series in the tool (from 1979); history before the other series begin is used only when it is analysed on its own.',
    ],
  },
]

export const COMBO_NOTE =
  'Equal Weight Combo (4 × 25%): a hypothetical portfolio holding 25% in each of the four series above, ' +
  'rebalanced back to equal weights every day. It is not an investable product; it shows how a simple ' +
  'diversified mix would have behaved. You can build your own combinations under "Edit setup".'

export const SOURCE_DISCLAIMER =
  'Data is provided for education and information only and is not investment advice. Past performance ' +
  'does not guarantee future results. Index and price data are the property of their respective providers.'
