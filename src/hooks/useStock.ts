import type { StockDetail, StockSummary } from '@contract'
import { useQuery } from '@tanstack/react-query'
import { stockDetailQuery, stockListQuery } from '@/api/stocks'

/**
 * One stock, for a detail view.
 *
 * `summary` is filled from the list cache when it is there, so arriving from
 * the list renders at once; `detail` follows with the fields only the detail
 * endpoint has. A deep link gets both from the detail request.
 *
 * `error` is the detail request's failure. With a `summary` from the list the
 * page can still be shown, so the caller decides how much that failure costs.
 */
export function useStock(symbol: string) {
  const detail = useQuery(stockDetailQuery(symbol))
  const list = useQuery({
    ...stockListQuery(),
    select: (stocks: StockSummary[]) => stocks.find((stock) => stock.symbol === symbol),
  })
  const summary: StockSummary | undefined = detail.data ?? list.data
  const stats: StockDetail | undefined = detail.data
  return {
    summary,
    detail: stats,
    // Not while it is being asked again: then the answer is pending, not failed.
    error: detail.isFetching ? null : detail.error,
    isPending: summary === undefined && detail.isPending,
    refetch: detail.refetch,
  }
}
