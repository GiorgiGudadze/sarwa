import type { StockSummary } from '@contract'

export const SORT_OPTIONS = [
  { value: 'symbol', label: 'Symbol A–Z' },
  { value: 'gainers', label: 'Top gainers' },
  { value: 'losers', label: 'Top losers' },
] as const

export type SortKey = (typeof SORT_OPTIONS)[number]['value']

export interface StockFilter {
  /** Free text matched against symbol and company name. */
  query: string
  /** When set, only these symbols are kept. */
  onlySymbols?: readonly string[]
  sort: SortKey
}

/** Day change as a fraction, from the REST snapshot. */
export function dayChangeRatio(stock: StockSummary): number {
  return (stock.price - stock.referencePrice) / stock.referencePrice
}

/**
 * Sorting uses the snapshot the list was fetched with, not live ticks, on
 * purpose: rows that reorder under the pointer every second are unusable.
 * The order catches up whenever the list refetches.
 */
const COMPARATORS: Record<SortKey, (a: StockSummary, b: StockSummary) => number> = {
  symbol: (a, b) => a.symbol.localeCompare(b.symbol),
  gainers: (a, b) => dayChangeRatio(b) - dayChangeRatio(a),
  losers: (a, b) => dayChangeRatio(a) - dayChangeRatio(b),
}

export function filterStocks(stocks: readonly StockSummary[], filter: StockFilter): StockSummary[] {
  const query = filter.query.trim().toLowerCase()
  const only = filter.onlySymbols ? new Set(filter.onlySymbols) : undefined

  return stocks
    .filter((stock) => {
      if (only && !only.has(stock.symbol)) return false
      if (!query) return true
      return stock.symbol.toLowerCase().includes(query) || stock.name.toLowerCase().includes(query)
    })
    .sort(COMPARATORS[filter.sort])
}
