import type { Change, Direction } from '@/lib/change'
import { cn } from '@/lib/cn'
import { formatSignedPercent, formatSignedPrice } from '@/lib/format'

const TEXT: Record<Direction, string> = {
  up: 'text-up',
  down: 'text-down',
  flat: 'text-muted',
}

const PILL: Record<Direction, string> = {
  up: 'bg-up-soft text-up',
  down: 'bg-down-soft text-down',
  flat: 'bg-raised text-muted',
}

interface ChangeTextProps {
  change: Change
  /** `pill` adds a tinted background; `plain` is text only. */
  variant?: 'plain' | 'pill'
  /** Also show the absolute move: `+$1.20 (+0.52%)`. */
  showAbsolute?: boolean
  className?: string
}

/**
 * A price change. Direction is carried by the sign as well as the colour, so
 * it does not depend on telling green from red.
 */
export function ChangeText({
  change,
  variant = 'plain',
  showAbsolute = false,
  className,
}: ChangeTextProps) {
  const percent = formatSignedPercent(change.ratio)
  return (
    <span
      className={cn(
        'live-value tabular-nums',
        variant === 'pill'
          ? cn('rounded-md px-1.5 py-0.5 text-xs font-semibold', PILL[change.direction])
          : TEXT[change.direction],
        className,
      )}
    >
      {showAbsolute ? `${formatSignedPrice(change.absolute)} (${percent})` : percent}
    </span>
  )
}
