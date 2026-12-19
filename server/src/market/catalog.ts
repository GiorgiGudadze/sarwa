export interface StockDefinition {
  symbol: string
  name: string
  exchange: 'NASDAQ' | 'NYSE'
  sector: string
  /** Nominal price around the simulator's anchor date, in USD. */
  basePrice: number
  /** Annualised volatility (0.3 = 30%). */
  volatility: number
  /** Annualised drift of the log price. */
  drift: number
  /** Shares outstanding, used to derive market cap. */
  sharesOutstanding: number
  /** Relative trading activity, 0–1. Busier names tick more often. */
  liquidity: number
}

const B = 1e9

/**
 * Familiar tickers so the UI reads naturally. Every price is simulated; see
 * `pricing.ts`. Kept one stock per line so it reads as a table.
 */
// prettier-ignore
export const CATALOG: readonly StockDefinition[] = [
  { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', sector: 'Technology', basePrice: 228, volatility: 0.26, drift: 0.1, sharesOutstanding: 15.1 * B, liquidity: 0.9 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', sector: 'Technology', basePrice: 436, volatility: 0.24, drift: 0.11, sharesOutstanding: 7.43 * B, liquidity: 0.85 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', sector: 'Technology', basePrice: 142, volatility: 0.52, drift: 0.2, sharesOutstanding: 24.5 * B, liquidity: 0.95 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ', sector: 'Communication Services', basePrice: 189, volatility: 0.29, drift: 0.1, sharesOutstanding: 12.2 * B, liquidity: 0.8 },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', exchange: 'NASDAQ', sector: 'Consumer Discretionary', basePrice: 214, volatility: 0.32, drift: 0.11, sharesOutstanding: 10.5 * B, liquidity: 0.85 },
  { symbol: 'META', name: 'Meta Platforms, Inc.', exchange: 'NASDAQ', sector: 'Communication Services', basePrice: 596, volatility: 0.37, drift: 0.12, sharesOutstanding: 2.53 * B, liquidity: 0.8 },
  { symbol: 'TSLA', name: 'Tesla, Inc.', exchange: 'NASDAQ', sector: 'Consumer Discretionary', basePrice: 342, volatility: 0.62, drift: 0.08, sharesOutstanding: 3.21 * B, liquidity: 0.95 },
  { symbol: 'AVGO', name: 'Broadcom Inc.', exchange: 'NASDAQ', sector: 'Technology', basePrice: 224, volatility: 0.41, drift: 0.14, sharesOutstanding: 4.69 * B, liquidity: 0.7 },
  { symbol: 'NFLX', name: 'Netflix, Inc.', exchange: 'NASDAQ', sector: 'Communication Services', basePrice: 912, volatility: 0.36, drift: 0.12, sharesOutstanding: 0.43 * B, liquidity: 0.65 },
  { symbol: 'AMD', name: 'Advanced Micro Devices, Inc.', exchange: 'NASDAQ', sector: 'Technology', basePrice: 128, volatility: 0.5, drift: 0.09, sharesOutstanding: 1.62 * B, liquidity: 0.85 },
  { symbol: 'ADBE', name: 'Adobe Inc.', exchange: 'NASDAQ', sector: 'Technology', basePrice: 447, volatility: 0.34, drift: 0.05, sharesOutstanding: 0.44 * B, liquidity: 0.55 },
  { symbol: 'CRM', name: 'Salesforce, Inc.', exchange: 'NYSE', sector: 'Technology', basePrice: 338, volatility: 0.33, drift: 0.08, sharesOutstanding: 0.96 * B, liquidity: 0.55 },
  { symbol: 'ORCL', name: 'Oracle Corporation', exchange: 'NYSE', sector: 'Technology', basePrice: 171, volatility: 0.31, drift: 0.1, sharesOutstanding: 2.77 * B, liquidity: 0.6 },
  { symbol: 'INTC', name: 'Intel Corporation', exchange: 'NASDAQ', sector: 'Technology', basePrice: 21.4, volatility: 0.47, drift: -0.02, sharesOutstanding: 4.31 * B, liquidity: 0.8 },
  { symbol: 'CSCO', name: 'Cisco Systems, Inc.', exchange: 'NASDAQ', sector: 'Technology', basePrice: 59.2, volatility: 0.21, drift: 0.05, sharesOutstanding: 3.98 * B, liquidity: 0.6 },
  { symbol: 'QCOM', name: 'QUALCOMM Incorporated', exchange: 'NASDAQ', sector: 'Technology', basePrice: 158, volatility: 0.38, drift: 0.07, sharesOutstanding: 1.11 * B, liquidity: 0.6 },
  { symbol: 'PLTR', name: 'Palantir Technologies Inc.', exchange: 'NASDAQ', sector: 'Technology', basePrice: 72.5, volatility: 0.68, drift: 0.18, sharesOutstanding: 2.28 * B, liquidity: 0.9 },
  { symbol: 'UBER', name: 'Uber Technologies, Inc.', exchange: 'NYSE', sector: 'Industrials', basePrice: 66.8, volatility: 0.42, drift: 0.09, sharesOutstanding: 2.11 * B, liquidity: 0.7 },
  { symbol: 'SHOP', name: 'Shopify Inc.', exchange: 'NYSE', sector: 'Technology', basePrice: 108, volatility: 0.55, drift: 0.12, sharesOutstanding: 1.29 * B, liquidity: 0.65 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', exchange: 'NYSE', sector: 'Financials', basePrice: 243, volatility: 0.23, drift: 0.09, sharesOutstanding: 2.82 * B, liquidity: 0.7 },
  { symbol: 'BAC', name: 'Bank of America Corporation', exchange: 'NYSE', sector: 'Financials', basePrice: 45.6, volatility: 0.27, drift: 0.07, sharesOutstanding: 7.67 * B, liquidity: 0.75 },
  { symbol: 'GS', name: 'The Goldman Sachs Group, Inc.', exchange: 'NYSE', sector: 'Financials', basePrice: 578, volatility: 0.27, drift: 0.09, sharesOutstanding: 0.31 * B, liquidity: 0.5 },
  { symbol: 'V', name: 'Visa Inc.', exchange: 'NYSE', sector: 'Financials', basePrice: 315, volatility: 0.19, drift: 0.09, sharesOutstanding: 1.95 * B, liquidity: 0.6 },
  { symbol: 'MA', name: 'Mastercard Incorporated', exchange: 'NYSE', sector: 'Financials', basePrice: 527, volatility: 0.2, drift: 0.09, sharesOutstanding: 0.92 * B, liquidity: 0.55 },
  { symbol: 'PYPL', name: 'PayPal Holdings, Inc.', exchange: 'NASDAQ', sector: 'Financials', basePrice: 86.3, volatility: 0.41, drift: 0.02, sharesOutstanding: 1.0 * B, liquidity: 0.65 },
  { symbol: 'BRK.B', name: 'Berkshire Hathaway Inc.', exchange: 'NYSE', sector: 'Financials', basePrice: 472, volatility: 0.16, drift: 0.08, sharesOutstanding: 2.16 * B, liquidity: 0.5 },
  { symbol: 'JNJ', name: 'Johnson & Johnson', exchange: 'NYSE', sector: 'Health Care', basePrice: 152, volatility: 0.16, drift: 0.04, sharesOutstanding: 2.41 * B, liquidity: 0.55 },
  { symbol: 'LLY', name: 'Eli Lilly and Company', exchange: 'NYSE', sector: 'Health Care', basePrice: 792, volatility: 0.33, drift: 0.15, sharesOutstanding: 0.95 * B, liquidity: 0.55 },
  { symbol: 'PFE', name: 'Pfizer Inc.', exchange: 'NYSE', sector: 'Health Care', basePrice: 26.1, volatility: 0.24, drift: -0.01, sharesOutstanding: 5.67 * B, liquidity: 0.75 },
  { symbol: 'UNH', name: 'UnitedHealth Group Incorporated', exchange: 'NYSE', sector: 'Health Care', basePrice: 512, volatility: 0.27, drift: 0.06, sharesOutstanding: 0.92 * B, liquidity: 0.5 },
  { symbol: 'WMT', name: 'Walmart Inc.', exchange: 'NYSE', sector: 'Consumer Staples', basePrice: 92.4, volatility: 0.18, drift: 0.09, sharesOutstanding: 8.03 * B, liquidity: 0.65 },
  { symbol: 'COST', name: 'Costco Wholesale Corporation', exchange: 'NASDAQ', sector: 'Consumer Staples', basePrice: 941, volatility: 0.2, drift: 0.11, sharesOutstanding: 0.44 * B, liquidity: 0.5 },
  { symbol: 'KO', name: 'The Coca-Cola Company', exchange: 'NYSE', sector: 'Consumer Staples', basePrice: 62.7, volatility: 0.14, drift: 0.04, sharesOutstanding: 4.31 * B, liquidity: 0.6 },
  { symbol: 'PEP', name: 'PepsiCo, Inc.', exchange: 'NASDAQ', sector: 'Consumer Staples', basePrice: 158, volatility: 0.16, drift: 0.03, sharesOutstanding: 1.37 * B, liquidity: 0.5 },
  { symbol: 'MCD', name: "McDonald's Corporation", exchange: 'NYSE', sector: 'Consumer Discretionary', basePrice: 294, volatility: 0.17, drift: 0.06, sharesOutstanding: 0.72 * B, liquidity: 0.5 },
  { symbol: 'NKE', name: 'NIKE, Inc.', exchange: 'NYSE', sector: 'Consumer Discretionary', basePrice: 76.9, volatility: 0.31, drift: 0.0, sharesOutstanding: 1.49 * B, liquidity: 0.65 },
  { symbol: 'DIS', name: 'The Walt Disney Company', exchange: 'NYSE', sector: 'Communication Services', basePrice: 112, volatility: 0.28, drift: 0.04, sharesOutstanding: 1.81 * B, liquidity: 0.65 },
  { symbol: 'XOM', name: 'Exxon Mobil Corporation', exchange: 'NYSE', sector: 'Energy', basePrice: 108, volatility: 0.24, drift: 0.05, sharesOutstanding: 4.4 * B, liquidity: 0.65 },
  { symbol: 'CVX', name: 'Chevron Corporation', exchange: 'NYSE', sector: 'Energy', basePrice: 146, volatility: 0.23, drift: 0.04, sharesOutstanding: 1.8 * B, liquidity: 0.55 },
  { symbol: 'BA', name: 'The Boeing Company', exchange: 'NYSE', sector: 'Industrials', basePrice: 172, volatility: 0.39, drift: 0.03, sharesOutstanding: 0.75 * B, liquidity: 0.65 },
]

const BY_SYMBOL = new Map(CATALOG.map((stock) => [stock.symbol, stock]))

export function findStock(symbol: string): StockDefinition | undefined {
  return BY_SYMBOL.get(symbol)
}
