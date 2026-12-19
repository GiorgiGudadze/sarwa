import { z } from 'zod'

/** Chart periods the API can serve, shortest first. */
export const RANGES = ['1D', '1W', '1M', '3M', '1Y', '5Y'] as const
export const rangeSchema = z.enum(RANGES)
export type Range = z.infer<typeof rangeSchema>
export const DEFAULT_RANGE: Range = '1D'

export const symbolSchema = z.string().regex(/^[A-Z][A-Z.]{0,5}$/, 'Invalid ticker symbol')

export const stockSummarySchema = z.object({
  symbol: symbolSchema,
  name: z.string(),
  exchange: z.string(),
  sector: z.string(),
  /** Last traded price, in USD. */
  price: z.number().positive(),
  /** Price 24 hours ago: the baseline for the "day change" figures. */
  referencePrice: z.number().positive(),
  /** Epoch milliseconds at which `price` was observed. */
  ts: z.number().int(),
  /** Evenly spaced prices over the last 24 hours, oldest first. */
  sparkline: z.array(z.number().positive()),
})
export type StockSummary = z.infer<typeof stockSummarySchema>

export const stockListSchema = z.array(stockSummarySchema)

export const stockDetailSchema = stockSummarySchema.extend({
  marketCap: z.number().positive(),
  week52High: z.number().positive(),
  week52Low: z.number().positive(),
})
export type StockDetail = z.infer<typeof stockDetailSchema>

export const historyPointSchema = z.object({
  /** Epoch milliseconds, aligned to the range's step. */
  t: z.number().int(),
  price: z.number().positive(),
})
export type HistoryPoint = z.infer<typeof historyPointSchema>

/** The shortest custom window the history endpoint serves. */
export const MIN_WINDOW_MS = 60_000
/** How far back history reaches: ten years of 365.25 days. */
export const MAX_LOOKBACK_MS = 3_652.5 * 24 * 60 * 60 * 1000

/**
 * A custom history window, `?from=…&to=…` in epoch milliseconds. A `to` in the
 * future is served up to now, so a client may send its own clock's "now".
 */
export const historyWindowSchema = z
  .object({
    from: z.coerce.number().int(),
    to: z.coerce.number().int(),
  })
  .refine((window) => window.to - window.from >= MIN_WINDOW_MS, {
    message: `to must be at least ${MIN_WINDOW_MS / 1000} seconds after from`,
  })
export type HistoryWindow = z.infer<typeof historyWindowSchema>

export const historySchema = z.object({
  symbol: symbolSchema,
  /** The preset served, or null for a custom window. */
  range: rangeSchema.nullable(),
  /** The window served, in epoch milliseconds. `to` is at most the server's now. */
  from: z.number().int(),
  to: z.number().int(),
  /** Spacing between points. The live price belongs in the bucket `floor(now / stepMs)`. */
  stepMs: z.number().int().positive(),
  points: z.array(historyPointSchema),
})
export type History = z.infer<typeof historySchema>

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
})
export type ApiErrorBody = z.infer<typeof apiErrorSchema>

export const API_PREFIX = '/api'
