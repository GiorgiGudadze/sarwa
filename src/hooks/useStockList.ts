import { useQuery } from '@tanstack/react-query'
import { stockListQuery } from '@/api/stocks'

/** Every stock. One request, shared by every component that calls this. */
export function useStockList() {
  return useQuery(stockListQuery())
}
