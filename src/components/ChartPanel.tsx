import type { History, HistoryPoint } from '@contract'
import { lazy, Suspense } from 'react'
import { ApiError } from '@/api/http'
import { Skeleton } from '@/components/ui/Skeleton'
import { RetryButton, StatusMessage } from '@/components/ui/StatusMessage'
import { cn } from '@/lib/cn'
import { formatPrice } from '@/lib/format'
import { getRangeStats } from '@/lib/range-stats'

const PriceChart = lazy(() => import('./PriceChart'))

interface ChartPanelProps {
  history: History | undefined
  /** What the chart covers, for its text description: "past day". */
  phrase: string
  /** Whether the chart follows live prices. */
  live: boolean
  /** True while `history` is the previous range, shown until the requested one arrives. */
  isUpdating: boolean
  error: Error | null
  onRetry: () => void
  onHover: (point: HistoryPoint | null) => void
  /** A span was dragged across the chart. See `PriceChart`. */
  onSelectRange: (startMs: number, endMs: number, reachesNow: boolean) => void
  onZoomOut: () => void
}

/** The chart area in all its states: loading, failed, or drawn. */
export function ChartPanel({
  history,
  phrase,
  live,
  isUpdating,
  error,
  onRetry,
  onHover,
  onSelectRange,
  onZoomOut,
}: ChartPanelProps) {
  return (
    <div className="mt-4 h-72 sm:h-96">
      {history ? (
        <Suspense fallback={<ChartSkeleton />}>
          <div
            role="img"
            // `phrase` names the range being loaded, which these points are not yet.
            aria-label={
              isUpdating ? `${history.symbol} price chart, loading` : describe(history, phrase)
            }
            aria-busy={isUpdating}
            className={cn('size-full transition-opacity', isUpdating && 'opacity-50')}
          >
            <PriceChart
              history={history}
              live={live}
              onHover={onHover}
              onSelectRange={onSelectRange}
              onZoomOut={onZoomOut}
            />
          </div>
        </Suspense>
      ) : error instanceof ApiError && error.code === 'invalid_window' ? (
        // Asking again will not help; a different range will.
        <StatusMessage title="Can't show this time range" className="h-full justify-center">
          {error.message} Pick another range above.
        </StatusMessage>
      ) : error ? (
        <StatusMessage
          tone="error"
          title="Couldn't load the chart"
          className="h-full justify-center"
          action={<RetryButton onRetry={onRetry} />}
        >
          The price above is still live.
        </StatusMessage>
      ) : (
        <ChartSkeleton />
      )}
    </div>
  )
}

/** A one-line reading of the chart for people who cannot see it. */
function describe(history: History, phrase: string): string {
  const stats = getRangeStats(history.points)
  const last = history.points.at(-1)
  if (!stats || !last) return `${history.symbol} price chart`
  return (
    `${history.symbol} price, ${phrase}: ` +
    `from ${formatPrice(stats.open)} to ${formatPrice(last.price)}, ` +
    `low ${formatPrice(stats.low)}, high ${formatPrice(stats.high)}.`
  )
}

function ChartSkeleton() {
  return (
    <div role="status" aria-label="Loading chart" className="size-full">
      <Skeleton className="size-full rounded-xl" />
    </div>
  )
}
