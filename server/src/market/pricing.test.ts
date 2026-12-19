import { describe, expect, it } from 'vitest'
import { CATALOG, findStock } from './catalog.ts'
import { DAY_MS, priceAt, SECOND_MS } from './pricing.ts'

const NOW = Date.UTC(2026, 5, 15, 14, 30)
const apple = findStock('AAPL')!

describe('priceAt', () => {
  it('is a pure function of stock and time', () => {
    expect(priceAt(apple, NOW)).toBe(priceAt(apple, NOW))
  })

  it('gives different stocks different paths', () => {
    const microsoft = findStock('MSFT')!
    const appleMove = priceAt(apple, NOW) / priceAt(apple, NOW - DAY_MS)
    const microsoftMove = priceAt(microsoft, NOW) / priceAt(microsoft, NOW - DAY_MS)
    expect(appleMove).not.toBe(microsoftMove)
  })

  it('returns positive prices rounded to cents for every stock', () => {
    for (const stock of CATALOG) {
      const price = priceAt(stock, NOW)
      expect(price).toBeGreaterThan(0)
      expect(Number.isInteger(Math.round(price * 100))).toBe(true)
      expect(price).toBeCloseTo(Math.round(price * 100) / 100, 10)
    }
  })

  it('moves continuously: a second apart is never a jump', () => {
    for (let i = 0; i < 500; i++) {
      const t = NOW + i * SECOND_MS
      const change = Math.abs(priceAt(apple, t + SECOND_MS) / priceAt(apple, t) - 1)
      expect(change).toBeLessThan(0.002)
    }
  })

  it('actually moves over a day', () => {
    const samples = new Set<number>()
    for (let i = 0; i < 24; i++) samples.add(priceAt(apple, NOW - i * 60 * 60 * SECOND_MS))
    expect(samples.size).toBeGreaterThan(20)
  })
})
