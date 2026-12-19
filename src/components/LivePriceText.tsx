import type { StockPrice } from '@/hooks/useStockPrice'
import { cn } from '@/lib/cn'
import { formatPrice } from '@/lib/format'

interface LivePriceTextProps {
  value: StockPrice
  /**
   * How a price move is signalled: `fill` tints the background as well (for
   * small prices in a list), `text` only colours the digits (for a headline).
   */
  flash?: 'fill' | 'text'
  className?: string
}

/** A price that briefly lights up green or red when it moves. */
export function LivePriceText({ value, flash = 'fill', className }: LivePriceTextProps) {
  return (
    <span
      // A new key per tick remounts the span, which restarts the CSS animation.
      key={value.flash ? value.ts : 'steady'}
      className={cn(
        'live-value tabular-nums',
        // The negative margin cancels the padding, so the tint has room
        // without shifting the digits out of alignment.
        flash === 'fill' && '-mx-1 rounded px-1',
        value.flash && `flash-${flash}-${value.flash}`,
        className,
      )}
    >
      {formatPrice(value.price)}
    </span>
  )
}
