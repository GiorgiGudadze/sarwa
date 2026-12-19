import { createContext, useContext } from 'react'
import type { Realtime } from '@/api/realtime/create-realtime'

/** Carries the app's one socket client and price store. `App` provides it. */
export const RealtimeContext = createContext<Realtime | null>(null)

export function useRealtime(): Realtime {
  const realtime = useContext(RealtimeContext)
  if (!realtime) throw new Error('useRealtime must be used inside <RealtimeContext>')
  return realtime
}
