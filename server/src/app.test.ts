import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  apiErrorSchema,
  historySchema,
  MAX_LOOKBACK_MS,
  stockDetailSchema,
  stockListSchema,
} from '../../contract/index.ts'
import { type App, buildApp } from './app.ts'
import { CATALOG } from './market/catalog.ts'

let app: App

beforeAll(async () => {
  app = await buildApp()
})

afterAll(async () => {
  await app.close()
})

describe('REST API', () => {
  it('lists every stock in the contract shape', async () => {
    const response = await app.fastify.inject({ url: '/api/stocks' })
    expect(response.statusCode).toBe(200)
    const stocks = stockListSchema.parse(response.json())
    expect(stocks.map((stock) => stock.symbol)).toEqual(CATALOG.map((stock) => stock.symbol))
  })

  it('returns one stock, matching the symbol case-insensitively', async () => {
    const response = await app.fastify.inject({ url: '/api/stocks/aapl' })
    expect(response.statusCode).toBe(200)
    expect(stockDetailSchema.parse(response.json()).symbol).toBe('AAPL')
  })

  it('handles symbols with a dot', async () => {
    const response = await app.fastify.inject({ url: '/api/stocks/BRK.B' })
    expect(response.statusCode).toBe(200)
  })

  it('answers 404 for an unknown stock', async () => {
    const response = await app.fastify.inject({ url: '/api/stocks/NOPE' })
    expect(response.statusCode).toBe(404)
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('stock_not_found')
  })

  it('serves history for a range and defaults to 1D', async () => {
    const week = await app.fastify.inject({ url: '/api/stocks/AAPL/history?range=1W' })
    expect(historySchema.parse(week.json()).range).toBe('1W')

    const fallback = await app.fastify.inject({ url: '/api/stocks/AAPL/history' })
    expect(historySchema.parse(fallback.json()).range).toBe('1D')
  })

  it('answers 400 for an unsupported range', async () => {
    const response = await app.fastify.inject({ url: '/api/stocks/AAPL/history?range=2H' })
    expect(response.statusCode).toBe(400)
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('invalid_range')
  })

  it('answers 404 in the error shape for unknown routes', async () => {
    const response = await app.fastify.inject({ url: '/api/nope' })
    expect(response.statusCode).toBe(404)
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('not_found')
  })
})

describe('history for a custom window', () => {
  const NOW = Date.UTC(2026, 5, 15, 14, 32, 17)
  const HOUR = 60 * 60 * 1000
  let fixed: App

  beforeAll(async () => {
    fixed = await buildApp({ now: () => NOW })
  })
  afterAll(async () => {
    await fixed.close()
  })

  const get = (query: string) => fixed.fastify.inject({ url: `/api/stocks/AAPL/history?${query}` })

  it('serves the window asked for, with points inside it', async () => {
    const from = NOW - 3 * HOUR
    const to = NOW - HOUR
    const history = historySchema.parse((await get(`from=${from}&to=${to}`)).json())

    expect(history).toMatchObject({ symbol: 'AAPL', range: null, from, to })
    expect(history.points[0]!.t).toBeGreaterThanOrEqual(from)
    expect(history.points.at(-1)!.t).toBeLessThanOrEqual(to)
    expect(history.points.length).toBeGreaterThan(100)
  })

  it('serves a window that reaches past now up to now, like a live preset', async () => {
    const history = historySchema.parse((await get(`from=${NOW - HOUR}&to=${NOW + 5000}`)).json())
    expect(history.to).toBe(NOW)
    expect(NOW - history.points.at(-1)!.t).toBeLessThan(history.stepMs)
  })

  it.each([
    ['a window shorter than a minute', `from=${NOW - 30_000}&to=${NOW}`],
    ['a window that ends before it starts', `from=${NOW}&to=${NOW - HOUR}`],
    ['a window that starts in the future', `from=${NOW + HOUR}&to=${NOW + 2 * HOUR}`],
    ['a window more than ten years back', `from=${NOW - MAX_LOOKBACK_MS - HOUR}&to=${NOW}`],
    ['a non-numeric bound', `from=yesterday&to=${NOW}`],
    ['only one bound', `from=${NOW - HOUR}`],
    ['both a window and a range', `range=1D&from=${NOW - HOUR}&to=${NOW}`],
  ])('answers 400 for %s', async (_case, query) => {
    const response = await get(query)
    expect(response.statusCode).toBe(400)
    expect(apiErrorSchema.parse(response.json()).error.code).toBe('invalid_window')
  })

  it('explains a bound that is not a time in words a person can read', async () => {
    const response = await get(`from=NaN&to=${NOW}`)
    expect(apiErrorSchema.parse(response.json()).error.message).toBe(
      'From and To must be times, with From at least a minute before To.',
    )
  })
})
