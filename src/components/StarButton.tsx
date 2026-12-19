import { StarIcon } from '@/components/ui/icons'
import { cn } from '@/lib/cn'
import { useIsWatched, useToggleWatched } from '@/stores/watchlist'

interface StarButtonProps {
  symbol: string
  /** `icon` is a bare star for dense lists; `labelled` adds text for a page header. */
  variant?: 'icon' | 'labelled'
  className?: string
}

export function StarButton({ symbol, variant = 'icon', className }: StarButtonProps) {
  const watched = useIsWatched(symbol)
  const toggle = useToggleWatched()
  const label = watched ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => toggle(symbol)}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg transition-colors',
        watched ? 'text-star' : 'text-subtle hover:text-fg',
        variant === 'icon'
          ? 'size-10'
          : 'border border-line bg-surface px-3 py-2 text-sm font-medium hover:bg-raised',
        className,
      )}
    >
      {/* Re-keying on the state replays the pop animation each time it is starred. */}
      <StarIcon
        key={String(watched)}
        filled={watched}
        className={watched ? 'star-pop' : undefined}
      />
      {variant === 'labelled' ? (
        <span className="text-fg">{watched ? 'Watching' : 'Watch'}</span>
      ) : null}
    </button>
  )
}
