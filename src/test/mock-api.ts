import { type ApiErrorBody, historyWindowSchema, rangeSchema, type StockSummary } from '@contract'
import { vi } from 'vitest'
import { detailFor, historyFor, STOCKS } from './fixtures'

function errorResponse(status: number, code: string): Response {
  const body: ApiErrorBody = { error: { code, message: code } }
  return Response.json(body, { status })
}

/**
 * Replaces `fetch` with an in-memory version of the REST API.
 * Returns the mock, so tests can inspect calls or queue a one-off failure with
 * `mockRejectedValueOnce` / `mockResolvedValueOnce`.
 */
export function mockApi(stocks: StockSummary[] = STOCKS) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
    const url = new URL(String(input), 'http://localhost')
    if (url.pathname === '/api/stocks') return Response.json(stocks)

    const match = /^\/api\/stocks\/([^/]+)(\/history)?$/.exec(url.pathname)
    const stock = match && stocks.find((item) => item.symbol === decodeURIComponent(match[1]!))
    if (!match || !stock) return errorResponse(404, 'stock_not_found')
    if (!match[2]) return Response.json(detailFor(stock))

    if (url.searchParams.has('from') || url.searchParams.has('to')) {
      const window = historyWindowSchema.safeParse(Object.fromEntries(url.searchParams))
      if (!window.success) return errorResponse(400, 'invalid_window')
      // The same points as a preset: tests check what is asked for and how it is labelled.
      return Response.json({ ...historyFor(stock, '1D'), range: null, ...window.data })
    }
    const range = rangeSchema.safeParse(url.searchParams.get('range') ?? '1D')
    if (!range.success) return errorResponse(400, 'invalid_range')
    return Response.json(historyFor(stock, range.data))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** The request paths (with query string) the app has fetched so far. */
export function requestedPaths(fetchMock: ReturnType<typeof mockApi>): string[] {
  return fetchMock.mock.calls.map(([input]) => String(input))
}
