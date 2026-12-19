import { describe, expect, it } from 'vitest'
import { historySchema, RANGES, stockDetailSchema } from '../../../contract/index.ts'
import { findStock } from './catalog.ts'
import {
  getDetail,
  getHistory,
  getSummary,
  getWindowHistory,
  MAX_WINDOW_POINTS,
  RANGE_CONFIG,
  stepForSpan,
} from './history.ts'
import { priceAt } from './pricing.ts'

const NOW = Date.UTC(2026, 5, 15, 14, 32, 17)
const stock = findStock('NVDA')!

describe('getHistory', () => {
  it.each(RANGES)('returns evenly spaced, step-aligned points for %s', (range) => {
    const history = getHistory(stock, range, NOW)
    const { durationMs, stepMs } = RANGE_CONFIG[range]

    expect(historySchema.safeParse(history).success).toBe(true)
    expect(history.stepMs).toBe(stepMs)
    expect(history.points).toHaveLength(durationMs / stepMs + 1)

    const last = history.points.at(-1)!
    expect(last.t).toBeLessThanOrEqual(NOW)
    expect(NOW - last.t).toBeLessThan(stepMs)
    for (const [index, point] of history.points.entries()) {
      expect(point.t % stepMs).toBe(0)
      if (index > 0) expect(point.t - history.points[index - 1]!.t).toBe(stepMs)
    }
  })

  it('agrees with the live price function', () => {
    const history = getHistory(stock, '1D', NOW)
    for (const point of history.points) {
      expect(point.price).toBe(priceAt(stock, point.t))
    }
  })
})

describe('getWindowHistory', () => {
  const MINUTE = 60_000
  const DAY = 24 * 60 * MINUTE

  it.each([
    ['one minute', MINUTE],
    ['five minutes', 5 * MINUTE],
    ['a day and a half', 1.5 * DAY],
    ['a year', 365 * DAY],
    ['ten years', 3652 * DAY],
  ])('keeps %s within the point budget, on step boundaries', (_label, span) => {
    const history = getWindowHistory(stock, NOW - span, NOW, NOW)
    expect(historySchema.safeParse(history).success).toBe(true)
    expect(history.points.length).toBeGreaterThan(1)
    expect(history.points.length).toBeLessThanOrEqual(MAX_WINDOW_POINTS + 1)
    for (const point of history.points) expect(point.t % history.stepMs).toBe(0)
  })

  it('uses the finest step that fits: seconds for minutes, weeks for a decade', () => {
    expect(stepForSpan(5 * MINUTE)).toBe(5_000)
    expect(stepForSpan(DAY)).toBe(5 * MINUTE)
    expect(stepForSpan(3652 * DAY)).toBe(7 * DAY)
  })

  it('samples the same price function as the live feed', () => {
    const history = getWindowHistory(stock, NOW - 10 * MINUTE, NOW, NOW)
    for (const point of history.points) expect(point.price).toBe(priceAt(stock, point.t))
  })
})

describe('getSummary', () => {
  it('measures day change from the first point of the 1D chart', () => {
    const summary = getSummary(stock, NOW)
    const history = getHistory(stock, '1D', NOW)
    expect(summary.referencePrice).toBe(history.points[0]!.price)
  })

  it('ends the sparkline on the current price', () => {
    const summary = getSummary(stock, NOW)
    expect(summary.sparkline.at(-1)).toBe(summary.price)
    expect(summary.sparkline.length).toBeGreaterThan(40)
  })
})

describe('getDetail', () => {
  it('brackets the current price with the 52-week range', () => {
    const detail = getDetail(stock, NOW)
    expect(stockDetailSchema.safeParse(detail).success).toBe(true)
    expect(detail.week52Low).toBeLessThanOrEqual(detail.price)
    expect(detail.week52High).toBeGreaterThanOrEqual(detail.price)
    expect(detail.marketCap).toBeCloseTo(detail.price * stock.sharesOutstanding, 0)
  })
})
