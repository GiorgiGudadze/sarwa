import type { History, Range, StockDetail, StockSummary } from '@contract'

/** When the fixture snapshots were "taken". Live ticks in tests use later timestamps. */
export const SNAPSHOT_TS = 1_750_000_000_000

function stock(symbol: string, name: string, price: number, referencePrice: number): StockSummary {
  return {
    symbol,
    name,
    exchange: 'NASDAQ',
    sector: 'Technology',
    price,
    referencePrice,
    ts: SNAPSHOT_TS,
    sparkline: [referencePrice, (referencePrice + price) / 2, price],
  }
}

/** Day changes: AAPL +2%, MSFT −1%, TSLA +10%. */
export const STOCKS: StockSummary[] = [
  stock('AAPL', 'Apple Inc.', 204, 200),
  stock('MSFT', 'Microsoft Corporation', 396, 400),
  stock('TSLA', 'Tesla, Inc.', 330, 300),
]

export function detailFor(summary: StockSummary): StockDetail {
  return {
    ...summary,
    marketCap: 3.2e12,
    week52High: summary.price * 1.25,
    week52Low: summary.price * 0.75,
  }
}

const STEP_MS = 5 * 60 * 1000

/** A short history that opens at the reference price and ends at the snapshot price. */
export function historyFor(summary: StockSummary, range: Range): History {
  const end = Math.floor(SNAPSHOT_TS / STEP_MS) * STEP_MS
  return {
    symbol: summary.symbol,
    range,
    from: end - 2 * STEP_MS,
    to: SNAPSHOT_TS,
    stepMs: STEP_MS,
    points: [
      { t: end - 2 * STEP_MS, price: summary.referencePrice },
      { t: end - STEP_MS, price: summary.referencePrice - 5 },
      { t: end, price: summary.price },
    ],
  }
}
