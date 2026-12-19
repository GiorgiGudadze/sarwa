import type { StockDefinition } from './catalog.ts'
import { seedFromString, valueNoise } from './noise.ts'

export const SECOND_MS = 1000
export const MINUTE_MS = 60 * SECOND_MS
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS
export const YEAR_MS = 365.25 * DAY_MS

/** Drift is measured from here, so `basePrice` is "the price around this date". */
const ANCHOR_MS = Date.UTC(2026, 0, 1)

/** Shortest noise period. Below this the price is a straight line between knots. */
const FASTEST_PERIOD_MS = 2 * SECOND_MS
/** 27 doublings of 2 s is about 4.25 years: enough structure for the 5Y chart. */
const OCTAVE_COUNT = 27
/**
 * Scales octave amplitude so the summed noise has roughly the variance of a
 * random walk with the stock's annualised volatility.
 */
const AMPLITUDE_SCALE = 0.85
/** Sub-minute moves are exaggerated so live ticks are visible in a demo. */
const MICRO_BOOST = 2.5

interface Octave {
  periodMs: number
  /** Amplitude per unit of volatility. */
  amplitude: number
  seedSalt: number
}

const OCTAVES: readonly Octave[] = Array.from({ length: OCTAVE_COUNT }, (_, k) => {
  const periodMs = FASTEST_PERIOD_MS * 2 ** k
  const boost = periodMs <= MINUTE_MS ? MICRO_BOOST : 1
  return {
    periodMs,
    amplitude: Math.sqrt(periodMs / YEAR_MS) * AMPLITUDE_SCALE * boost,
    seedSalt: Math.imul(k + 1, 0x632be5ab),
  }
})

const seedCache = new Map<string, number>()

function seedFor(symbol: string): number {
  let seed = seedCache.get(symbol)
  if (seed === undefined) {
    seed = seedFromString(symbol)
    seedCache.set(symbol, seed)
  }
  return seed
}

/**
 * The simulated price of a stock at any instant, past or present.
 *
 * It is a pure function: fractal noise (octaves of value noise whose amplitude
 * grows with the square root of their period, like a random walk) on top of a
 * steady drift. Because there is no stored state, a chart fetched over REST
 * and a tick pushed over the socket always agree, and a server restart cannot
 * leave a gap or a jump.
 */
export function priceAt(stock: StockDefinition, timeMs: number): number {
  const seed = seedFor(stock.symbol)
  let logReturn = (stock.drift * (timeMs - ANCHOR_MS)) / YEAR_MS

  for (const octave of OCTAVES) {
    const octaveSeed = seed ^ octave.seedSalt
    // A per-octave phase stops every octave from having a knot at the same instant.
    const phase = (octaveSeed >>> 8) / 0x1000000
    logReturn +=
      stock.volatility * octave.amplitude * valueNoise(octaveSeed, timeMs / octave.periodMs + phase)
  }

  return roundToCents(stock.basePrice * Math.exp(logReturn))
}

export function roundToCents(value: number): number {
  return Math.max(0.01, Math.round(value * 100) / 100)
}
