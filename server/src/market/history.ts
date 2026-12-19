import type { History, Range, StockDetail, StockSummary } from '../../../contract/index.ts'
import type { StockDefinition } from './catalog.ts'
import { DAY_MS, HOUR_MS, MINUTE_MS, priceAt, roundToCents, SECOND_MS } from './pricing.ts'

interface RangeConfig {
  durationMs: number
  stepMs: number
}

export const RANGE_CONFIG: Record<Range, RangeConfig> = {
  '1D': { durationMs: DAY_MS, stepMs: 5 * MINUTE_MS },
  '1W': { durationMs: 7 * DAY_MS, stepMs: 30 * MINUTE_MS },
  '1M': { durationMs: 30 * DAY_MS, stepMs: 2 * HOUR_MS },
  '3M': { durationMs: 90 * DAY_MS, stepMs: 6 * HOUR_MS },
  '1Y': { durationMs: 365 * DAY_MS, stepMs: DAY_MS },
  // 260 weeks: every duration must be a whole number of steps.
  '5Y': { durationMs: 260 * 7 * DAY_MS, stepMs: 7 * DAY_MS },
}

const SPARKLINE_STEP_MS = 30 * MINUTE_MS

function alignDown(timeMs: number, stepMs: number): number {
  return Math.floor(timeMs / stepMs) * stepMs
}

/**
 * Points from `range` ago up to the current step boundary. The newest point is
 * the start of the bucket the live price is still moving in, so a client can
 * keep the chart current by overwriting its last point with each tick.
 */
export function getHistory(stock: StockDefinition, range: Range, nowMs: number): History {
  const { durationMs, stepMs } = RANGE_CONFIG[range]
  const end = alignDown(nowMs, stepMs)
  const start = end - durationMs
  return {
    symbol: stock.symbol,
    range,
    from: start,
    to: nowMs,
    stepMs,
    points: sample(stock, start, end, stepMs),
  }
}

/** Round steps for custom windows, finest first. */
const WINDOW_STEPS_MS = [
  5 * SECOND_MS,
  15 * SECOND_MS,
  30 * SECOND_MS,
  MINUTE_MS,
  2 * MINUTE_MS,
  5 * MINUTE_MS,
  15 * MINUTE_MS,
  30 * MINUTE_MS,
  HOUR_MS,
  2 * HOUR_MS,
  6 * HOUR_MS,
  12 * HOUR_MS,
  DAY_MS,
  7 * DAY_MS,
] as const

/** Enough points for a smooth line at any width, few enough to send and draw quickly. */
export const MAX_WINDOW_POINTS = 600

/** The finest round step that keeps a window of `spanMs` within `MAX_WINDOW_POINTS`. */
export function stepForSpan(spanMs: number): number {
  return (
    WINDOW_STEPS_MS.find((step) => spanMs / step <= MAX_WINDOW_POINTS) ?? WINDOW_STEPS_MS.at(-1)!
  )
}

/**
 * Points for a custom window. A window reaching past `nowMs` is served up to
 * now, ending on the bucket the live price is moving in, like a preset.
 * Validation (window length, how far back) is the caller's job.
 */
export function getWindowHistory(
  stock: StockDefinition,
  fromMs: number,
  toMs: number,
  nowMs: number,
): History {
  const to = Math.min(toMs, nowMs)
  const stepMs = stepForSpan(to - fromMs)
  const end = alignDown(to, stepMs)
  // The first step boundary inside the window; a window shorter than a step still gets a point.
  const start = Math.min(Math.ceil(fromMs / stepMs) * stepMs, end)
  return {
    symbol: stock.symbol,
    range: null,
    from: fromMs,
    to,
    stepMs,
    points: sample(stock, start, end, stepMs),
  }
}

function sample(stock: StockDefinition, start: number, end: number, stepMs: number) {
  const points = []
  for (let t = start; t <= end; t += stepMs) {
    points.push({ t, price: priceAt(stock, t) })
  }
  return points
}

/**
 * The instant the "day change" is measured from. It is the first point of the
 * 1D chart, so the list's day change and the chart's 1D change are the same number.
 */
function dayReferenceTime(nowMs: number): number {
  const { durationMs, stepMs } = RANGE_CONFIG['1D']
  return alignDown(nowMs, stepMs) - durationMs
}

export function getSummary(stock: StockDefinition, nowMs: number): StockSummary {
  const referenceTime = dayReferenceTime(nowMs)
  const sparkline = []
  for (let t = referenceTime; t < nowMs; t += SPARKLINE_STEP_MS) {
    sparkline.push(priceAt(stock, t))
  }
  const price = priceAt(stock, nowMs)
  sparkline.push(price)

  return {
    symbol: stock.symbol,
    name: stock.name,
    exchange: stock.exchange,
    sector: stock.sector,
    price,
    referencePrice: priceAt(stock, referenceTime),
    ts: nowMs,
    sparkline,
  }
}

export function getDetail(stock: StockDefinition, nowMs: number): StockDetail {
  const summary = getSummary(stock, nowMs)
  let high = summary.price
  let low = summary.price
  for (const point of getHistory(stock, '1Y', nowMs).points) {
    if (point.price > high) high = point.price
    if (point.price < low) low = point.price
  }
  return {
    ...summary,
    marketCap: roundToCents(summary.price * stock.sharesOutstanding),
    week52High: high,
    week52Low: low,
  }
}
