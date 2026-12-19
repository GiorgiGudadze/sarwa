import { z } from 'zod'
import { symbolSchema } from './stocks.ts'

export const WS_PATH = '/ws'

/** Upper bound on symbols in one subscribe/unsubscribe message. */
export const MAX_SYMBOLS_PER_MESSAGE = 200

const symbolListSchema = z.array(symbolSchema).min(1).max(MAX_SYMBOLS_PER_MESSAGE)

/**
 * Client → server.
 * Subscriptions are additive and idempotent. The server answers a `subscribe`
 * with an immediate `ticks` snapshot, so a client is current as soon as it
 * subscribes (including after a reconnect).
 */
export const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('subscribe'), symbols: symbolListSchema }),
  z.object({ type: z.literal('unsubscribe'), symbols: symbolListSchema }),
])
export type ClientMessage = z.infer<typeof clientMessageSchema>

export const tickSchema = z.object({
  symbol: symbolSchema,
  price: z.number().positive(),
  ts: z.number().int(),
})
export type Tick = z.infer<typeof tickSchema>

/**
 * Server → client.
 * `ticks` is batched: one message carries every price change since the last flush.
 * `heartbeat` lets the client detect a silently dead connection.
 */
export const serverMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ticks'), ticks: z.array(tickSchema) }),
  z.object({ type: z.literal('heartbeat'), ts: z.number().int() }),
  z.object({ type: z.literal('error'), code: z.string(), message: z.string() }),
])
export type ServerMessage = z.infer<typeof serverMessageSchema>
