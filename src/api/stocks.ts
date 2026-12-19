import { API_PREFIX, stockDetailSchema, stockListSchema } from '@contract'
import { queryOptions } from '@tanstack/react-query'
import { MINUTE_MS } from '@/lib/constants'
import { getJson } from './http'

/** Query keys for everything under "stocks". Invalidate `all` to refresh the lot. */
export const stockKeys = {
  all: ['stocks'] as const,
  list: () => [...stockKeys.all, 'list'] as const,
  detail: (symbol: string) => [...stockKeys.all, 'detail', symbol] as const,
  history: (symbol: string, range: string) => [...stockKeys.all, 'history', symbol, range] as const,
}

export const stockListQuery = () =>
  queryOptions({
    queryKey: stockKeys.list(),
    queryFn: ({ signal }) => getJson(`${API_PREFIX}/stocks`, stockListSchema, signal),
    // Live prices come over the socket. This periodic refetch keeps the slower
    // fields honest (sparkline, 24h reference price) and re-sorts the list.
    refetchInterval: MINUTE_MS,
  })

export const stockDetailQuery = (symbol: string) =>
  queryOptions({
    queryKey: stockKeys.detail(symbol),
    queryFn: ({ signal }) =>
      getJson(`${API_PREFIX}/stocks/${encodeURIComponent(symbol)}`, stockDetailSchema, signal),
  })
