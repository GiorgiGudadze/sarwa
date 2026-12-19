import type { Tick } from '../../../contract/index.ts'
import type { StockDefinition } from './catalog.ts'
import { priceAt } from './pricing.ts'

export type TickListener = (ticks: readonly Tick[]) => void

export interface MarketFeedOptions {
  stocks: readonly StockDefinition[]
  /** How often the feed looks for price changes. */
  intervalMs?: number
  /**
   * Scales every stock's chance of trading on an interval, 0–1. The default
   * gives the busiest names about one price change a second: lively, but
   * still readable in a list.
   */
  activity?: number
  now?: () => number
  random?: () => number
}

/**
 * Turns the price function into a stream of trades.
 *
 * On each interval every stock gets a chance to "trade" (weighted by its
 * liquidity). A tick is emitted only when the traded price differs from the
 * last one sent, and all ticks from one interval are delivered as one batch.
 */
export class MarketFeed {
  readonly #stocks: readonly StockDefinition[]
  readonly #bySymbol: Map<string, StockDefinition>
  readonly #intervalMs: number
  readonly #activity: number
  readonly #now: () => number
  readonly #random: () => number
  readonly #listeners = new Set<TickListener>()
  readonly #lastPrice = new Map<string, number>()
  #timer: ReturnType<typeof setInterval> | undefined

  constructor(options: MarketFeedOptions) {
    this.#stocks = options.stocks
    this.#bySymbol = new Map(options.stocks.map((stock) => [stock.symbol, stock]))
    this.#intervalMs = options.intervalMs ?? 250
    this.#activity = options.activity ?? 0.35
    this.#now = options.now ?? Date.now
    this.#random = options.random ?? Math.random
  }

  start(): void {
    if (this.#timer) return
    this.#timer = setInterval(() => this.step(), this.#intervalMs)
    // The feed alone should not keep the process alive.
    this.#timer.unref?.()
  }

  stop(): void {
    clearInterval(this.#timer)
    this.#timer = undefined
  }

  onTicks(listener: TickListener): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  has(symbol: string): boolean {
    return this.#bySymbol.has(symbol)
  }

  /** Current prices for the given symbols; unknown symbols are skipped. */
  snapshot(symbols: Iterable<string>): Tick[] {
    const ts = this.#now()
    const ticks: Tick[] = []
    for (const symbol of symbols) {
      const stock = this.#bySymbol.get(symbol)
      if (stock) ticks.push({ symbol, price: priceAt(stock, ts), ts })
    }
    return ticks
  }

  /** Runs one feed interval. Public so tests can drive the feed without timers. */
  step(): void {
    if (this.#listeners.size === 0) return
    const ts = this.#now()
    const ticks: Tick[] = []
    for (const stock of this.#stocks) {
      if (this.#random() > stock.liquidity * this.#activity) continue
      const price = priceAt(stock, ts)
      if (price === this.#lastPrice.get(stock.symbol)) continue
      this.#lastPrice.set(stock.symbol, price)
      ticks.push({ symbol: stock.symbol, price, ts })
    }
    if (ticks.length === 0) return
    for (const listener of this.#listeners) listener(ticks)
  }
}
