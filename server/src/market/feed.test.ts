import { describe, expect, it, vi } from 'vitest'
import type { Tick } from '../../../contract/index.ts'
import { CATALOG } from './catalog.ts'
import { MarketFeed } from './feed.ts'
import { priceAt } from './pricing.ts'

function createFeed() {
  let now = Date.UTC(2026, 5, 15, 14, 30)
  const feed = new MarketFeed({ stocks: CATALOG, now: () => now, random: () => 0 })
  return {
    feed,
    advance(ms: number) {
      now += ms
    },
    now: () => now,
  }
}

describe('MarketFeed', () => {
  it('delivers one batch per step with the current price of each stock', () => {
    const { feed, now } = createFeed()
    const listener = vi.fn<(ticks: readonly Tick[]) => void>()
    feed.onTicks(listener)

    feed.step()

    expect(listener).toHaveBeenCalledTimes(1)
    const ticks = listener.mock.calls[0]![0]
    expect(ticks).toHaveLength(CATALOG.length)
    for (const tick of ticks) {
      const stock = CATALOG.find((s) => s.symbol === tick.symbol)!
      expect(tick).toEqual({ symbol: stock.symbol, price: priceAt(stock, now()), ts: now() })
    }
  })

  it('only reports prices that changed since the last step', () => {
    const { feed, advance } = createFeed()
    const listener = vi.fn<(ticks: readonly Tick[]) => void>()
    feed.onTicks(listener)

    feed.step()
    feed.step() // same instant: nothing can have changed
    expect(listener).toHaveBeenCalledTimes(1)

    advance(60_000)
    feed.step()
    expect(listener).toHaveBeenCalledTimes(2)
    expect(listener.mock.calls[1]![0].length).toBeGreaterThan(0)
  })

  it('stops delivering after unsubscribe', () => {
    const { feed } = createFeed()
    const listener = vi.fn()
    const unsubscribe = feed.onTicks(listener)
    unsubscribe()
    feed.step()
    expect(listener).not.toHaveBeenCalled()
  })

  it('snapshots known symbols and skips unknown ones', () => {
    const { feed } = createFeed()
    const ticks = feed.snapshot(['AAPL', 'NOPE', 'MSFT'])
    expect(ticks.map((tick) => tick.symbol)).toEqual(['AAPL', 'MSFT'])
  })
})
