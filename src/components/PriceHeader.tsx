import type { History, HistoryPoint, StockSummary } from '@contract'
import { ChangeText } from '@/components/ui/ChangeText'
import { Skeleton } from '@/components/ui/Skeleton'
import { useStockPrice } from '@/hooks/useStockPrice'
import { getChange } from '@/lib/change'
import { formatPrice, formatTimestamp } from '@/lib/format'
import { precisionForSpan } from '@/lib/time-window'
import { LivePriceText } from './LivePriceText'

interface PriceHeaderProps {
  stock: StockSummary
  /**
   * The series for the selected range; the change is measured from its first
   * point. Undefined while it loads, never the previous range's series.
   */
  history: History | undefined
  /** The point under the chart's crosshair. While set, the header describes that point. */
  hovered: HistoryPoint | null
  /** What the change is over: "past day", "past 15 minutes", "Dec 12, 9:00 AM – …". */
  phrase: string
  /** Whether the chart follows live prices. A fixed past window measures to its own end. */
  live: boolean
}

/** The headline price: live by default, or the hovered point while scrubbing the chart. */
export function PriceHeader({ stock, history, hovered, phrase, live }: PriceHeaderProps) {
  const livePrice = useStockPrice(stock)
  const open = history?.points[0]?.price
  const close = live ? livePrice.price : (history?.points.at(-1)?.price ?? livePrice.price)
  const price = hovered ? hovered.price : close

  return (
    <div className="mt-6">
      <p className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
        {hovered ? formatPrice(hovered.price) : <LivePriceText value={livePrice} flash="text" />}
      </p>
      <p className="mt-2 flex min-h-6 items-center gap-2 text-sm">
        {history && open !== undefined ? (
          <>
            <ChangeText change={getChange(price, open)} showAbsolute className="font-medium" />
            <span className="text-muted">
              {hovered
                ? formatTimestamp(hovered.t, precisionForSpan(history.to - history.from))
                : phrase}
            </span>
          </>
        ) : (
          <Skeleton className="h-4 w-40" />
        )}
      </p>
    </div>
  )
}
