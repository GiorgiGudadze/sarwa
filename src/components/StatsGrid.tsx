import type { History, StockDetail, StockSummary } from '@contract'
import { Skeleton } from '@/components/ui/Skeleton'
import { useStockPrice } from '@/hooks/useStockPrice'
import { formatCompactCurrency, formatPrice } from '@/lib/format'
import { getRangeStats } from '@/lib/range-stats'

interface StatsGridProps {
  stock: StockSummary
  /** The series for the selected range; undefined while it loads. */
  history: History | undefined
  /** Fields from the detail endpoint; undefined while it loads, or when it failed. */
  detail: StockDetail | undefined
  /** The detail request failed: say so and offer `onRetryDetail`, instead of loading forever. */
  detailFailed: boolean
  onRetryDetail: () => void
  /** Names the chart's period in the labels: "1W" gives "1W high". */
  periodLabel: string
  /** Whether the live price counts towards the period's high and low. */
  live: boolean
}

export function StatsGrid({
  stock,
  history,
  detail,
  detailFailed,
  onRetryDetail,
  periodLabel,
  live,
}: StatsGridProps) {
  const { price } = useStockPrice(stock)
  const rangeStats = history ? getRangeStats(history.points, live ? price : undefined) : undefined

  const unavailable = detailFailed && !detail

  const stats: { label: string; value: string | undefined; fromDetail?: boolean }[] = [
    { label: `${periodLabel} open`, value: rangeStats && formatPrice(rangeStats.open) },
    { label: `${periodLabel} high`, value: rangeStats && formatPrice(rangeStats.high) },
    { label: `${periodLabel} low`, value: rangeStats && formatPrice(rangeStats.low) },
    {
      label: '52-week high',
      value: detail && formatPrice(Math.max(detail.week52High, price)),
      fromDetail: true,
    },
    {
      label: '52-week low',
      value: detail && formatPrice(Math.min(detail.week52Low, price)),
      fromDetail: true,
    },
    {
      label: 'Market cap',
      value: detail && formatCompactCurrency(detail.marketCap),
      fromDetail: true,
    },
  ]

  return (
    <section aria-label="Statistics" className="mt-8">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-surface p-4">
            <dt className="text-sm text-muted">{stat.label}</dt>
            <dd className="mt-1 font-medium tabular-nums">
              {stat.value ??
                (stat.fromDetail && unavailable ? (
                  <span className="text-subtle">
                    <span aria-hidden>—</span>
                    <span className="sr-only">Unavailable</span>
                  </span>
                ) : (
                  <Skeleton className="h-5 w-20" />
                ))}
            </dd>
          </div>
        ))}
      </dl>
      {unavailable && (
        <p role="alert" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-muted">Couldn't load the 52-week range and market cap.</span>
          <button
            type="button"
            onClick={onRetryDetail}
            className="rounded-md font-medium text-accent hover:underline"
          >
            Try again
          </button>
        </p>
      )}
    </section>
  )
}
