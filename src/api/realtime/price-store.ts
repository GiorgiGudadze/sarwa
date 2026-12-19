import type { Tick } from '@contract'

export interface LivePrice {
  price: number
  /** Epoch milliseconds of the tick that set this price. */
  ts: number
  /** Which way the price moved when it last changed; `none` for the first value seen. */
  direction: 'up' | 'down' | 'none'
}

type Listener = () => void

/**
 * Latest live price per symbol, with per-symbol subscriptions.
 *
 * It is deliberately outside React state: a tick for AAPL wakes only the
 * components showing AAPL (through `useSyncExternalStore`), so update cost
 * follows what is on screen, not the size of the list.
 */
export class PriceStore {
  readonly #prices = new Map<string, LivePrice>()
  readonly #listeners = new Map<string, Set<Listener>>()

  /** Returns the same object until the price changes, as `useSyncExternalStore` requires. */
  get(symbol: string): LivePrice | undefined {
    return this.#prices.get(symbol)
  }

  subscribe(symbol: string, listener: Listener): () => void {
    let listeners = this.#listeners.get(symbol)
    if (!listeners) {
      listeners = new Set()
      this.#listeners.set(symbol, listeners)
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) this.#listeners.delete(symbol)
    }
  }

  /** Applies a batch of ticks, then notifies each affected symbol's listeners once. */
  apply(ticks: readonly Tick[]): void {
    const changed = new Set<string>()
    for (const tick of ticks) {
      const previous = this.#prices.get(tick.symbol)
      if (previous && tick.ts < previous.ts) continue // late arrival
      if (previous?.price === tick.price) continue
      this.#prices.set(tick.symbol, {
        price: tick.price,
        ts: tick.ts,
        direction: !previous ? 'none' : tick.price > previous.price ? 'up' : 'down',
      })
      changed.add(tick.symbol)
    }
    for (const symbol of changed) {
      const listeners = this.#listeners.get(symbol)
      if (listeners) for (const listener of [...listeners]) listener()
    }
  }
}
