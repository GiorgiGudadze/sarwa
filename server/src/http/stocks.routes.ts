import type { FastifyInstance, FastifyReply } from 'fastify'
import {
  API_PREFIX,
  type ApiErrorBody,
  historyWindowSchema,
  MAX_LOOKBACK_MS,
  rangeSchema,
  symbolSchema,
} from '../../../contract/index.ts'
import { CATALOG, findStock, type StockDefinition } from '../market/catalog.ts'
import { getDetail, getHistory, getSummary, getWindowHistory } from '../market/history.ts'

export interface StockRoutesOptions {
  now: () => number
}

function sendError(reply: FastifyReply, status: number, code: string, message: string) {
  const body: ApiErrorBody = { error: { code, message } }
  return reply.status(status).send(body)
}

/** Resolves the `:symbol` param, replying with an error when it is not a listed stock. */
function resolveStock(rawSymbol: string, reply: FastifyReply): StockDefinition | undefined {
  const parsed = symbolSchema.safeParse(rawSymbol.toUpperCase())
  const stock = parsed.success ? findStock(parsed.data) : undefined
  if (!stock) {
    void sendError(reply, 404, 'stock_not_found', `No stock with symbol "${rawSymbol}"`)
  }
  return stock
}

export function registerStockRoutes(app: FastifyInstance, { now }: StockRoutesOptions): void {
  app.get(`${API_PREFIX}/health`, () => ({ status: 'ok', ts: now() }))

  app.get(`${API_PREFIX}/stocks`, () => {
    const ts = now()
    return CATALOG.map((stock) => getSummary(stock, ts))
  })

  app.get<{ Params: { symbol: string } }>(`${API_PREFIX}/stocks/:symbol`, (request, reply) => {
    const stock = resolveStock(request.params.symbol, reply)
    if (!stock) return reply
    return getDetail(stock, now())
  })

  app.get<{ Params: { symbol: string }; Querystring: Record<string, string | undefined> }>(
    `${API_PREFIX}/stocks/:symbol/history`,
    (request, reply) => {
      const stock = resolveStock(request.params.symbol, reply)
      if (!stock) return reply

      // A custom window (`from` and `to`) or a preset (`range`), never both.
      const { from, to } = request.query
      if (from !== undefined || to !== undefined) {
        if (request.query.range !== undefined) {
          return sendError(reply, 400, 'invalid_window', 'Send either range or from and to')
        }
        const window = historyWindowSchema.safeParse({ from, to })
        if (!window.success) {
          // Written for whoever reads it in the app, not the validator's own wording.
          return sendError(
            reply,
            400,
            'invalid_window',
            'From and To must be times, with From at least a minute before To.',
          )
        }
        const nowMs = now()
        if (window.data.from > nowMs) {
          return sendError(reply, 400, 'invalid_window', 'The window starts in the future')
        }
        if (window.data.from < nowMs - MAX_LOOKBACK_MS) {
          return sendError(reply, 400, 'invalid_window', 'History reaches back ten years')
        }
        return getWindowHistory(stock, window.data.from, window.data.to, nowMs)
      }

      const range = rangeSchema.safeParse(request.query.range ?? '1D')
      if (!range.success) {
        return sendError(
          reply,
          400,
          'invalid_range',
          `range must be one of ${rangeSchema.options.join(', ')}`,
        )
      }
      return getHistory(stock, range.data, now())
    },
  )
}
