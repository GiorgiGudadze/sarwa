import { useCallback, useSyncExternalStore } from 'react'
import type { ConnectionStatus } from '@/api/realtime/realtime-client'
import { useRealtime } from './useRealtime'

/** The socket's state, for telling the user whether prices are live. */
export function useConnectionStatus(): ConnectionStatus {
  const { client } = useRealtime()
  const subscribe = useCallback((onChange: () => void) => client.onStatus(onChange), [client])
  const getSnapshot = useCallback(() => client.status, [client])
  return useSyncExternalStore(subscribe, getSnapshot)
}
