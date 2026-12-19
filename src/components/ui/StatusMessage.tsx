import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { AlertIcon } from './icons'

interface StatusMessageProps {
  title: string
  children?: ReactNode
  /** `error` is announced to assistive technology immediately. */
  tone?: 'neutral' | 'error'
  icon?: ReactNode
  action?: ReactNode
  className?: string
}

/** A centred message for empty, not-found and error states. */
export function StatusMessage({
  title,
  children,
  tone = 'neutral',
  icon,
  action,
  className,
}: StatusMessageProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn('flex flex-col items-center gap-2 px-6 py-10 text-center', className)}
    >
      <div className={tone === 'error' ? 'text-down' : 'text-subtle'}>
        {icon ?? (tone === 'error' ? <AlertIcon width={28} height={28} /> : null)}
      </div>
      <p className="font-semibold">{title}</p>
      {children ? <p className="max-w-xs text-sm text-muted">{children}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

/** The look of a message's action, for a link that stands where a button would. */
export const statusActionClass =
  'rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium hover:bg-raised'

export function RetryButton({ onRetry }: { onRetry: () => void }) {
  return (
    <button type="button" onClick={onRetry} className={statusActionClass}>
      Try again
    </button>
  )
}
