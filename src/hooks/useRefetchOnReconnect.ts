import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { stockKeys } from '@/api/stocks'
import { useRealtime } from './useRealtime'

/**
 * Ticks missed while the socket was down are gone for good, so when the
 * connection comes back the REST data is refetched to close the gap.
 */
export function useRefetchOnReconnect(): void {
  const queryClient = useQueryClient()
  const { client } = useRealtime()

  useEffect(() => {
    let hasBeenOpen = client.status === 'open'
    return client.onStatus((status) => {
      if (status !== 'open') return
      if (hasBeenOpen) void queryClient.invalidateQueries({ queryKey: stockKeys.all })
      hasBeenOpen = true
    })
  }, [client, queryClient])
}
