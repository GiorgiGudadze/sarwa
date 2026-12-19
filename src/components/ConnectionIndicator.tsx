import type { ConnectionStatus } from '@/api/realtime/realtime-client'
import { useConnectionStatus } from '@/hooks/useConnectionStatus'
import { cn } from '@/lib/cn'

const PRESENTATION: Record<ConnectionStatus, { label: string; dot: string; pulse: boolean }> = {
  open: { label: 'Live', dot: 'bg-up', pulse: true },
  connecting: { label: 'Connecting…', dot: 'bg-warn', pulse: false },
  reconnecting: { label: 'Reconnecting…', dot: 'bg-warn', pulse: false },
  offline: { label: 'Offline · retrying', dot: 'bg-down', pulse: false },
  closed: { label: 'Disconnected', dot: 'bg-subtle', pulse: false },
}

/** Tells the user whether the prices on screen are live right now. */
export function ConnectionIndicator() {
  const status = useConnectionStatus()
  const { label, dot, pulse } = PRESENTATION[status]

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm text-muted"
    >
      <span className="relative flex size-2">
        {pulse ? (
          <span
            className={cn(
              'absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping',
              dot,
            )}
          />
        ) : null}
        <span className={cn('relative inline-flex size-2 rounded-full', dot)} />
      </span>
      {label}
    </div>
  )
}
