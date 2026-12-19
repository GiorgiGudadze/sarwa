import type { HistoryPoint, StockDetail, StockSummary } from '@contract'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { historyQuery } from '@/api/history'
import { ApiError } from '@/api/http'
import { ChartPanel } from '@/components/ChartPanel'
import { PriceHeader } from '@/components/PriceHeader'
import { StarButton } from '@/components/StarButton'
import { StatsGrid } from '@/components/StatsGrid'
import { TimeRangePicker } from '@/components/TimeRangePicker'
import { ChevronLeftIcon } from '@/components/ui/icons'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Skeleton } from '@/components/ui/Skeleton'
import { RetryButton, statusActionClass, StatusMessage } from '@/components/ui/StatusMessage'
import { useChartSelection } from '@/hooks/useChartSelection'
import { useStock } from '@/hooks/useStock'
import { RANGE_OPTIONS, RANGE_PHRASE } from '@/lib/range'
import {
  describeWindow,
  isLiveSelection,
  windowFromSelection,
  zoomOutSelection,
} from '@/lib/time-window'

/** Route component for `/stocks/:symbol`. */
export function StockDetailPage() {
  const params = useParams()
  const symbol = (params.symbol ?? '').toUpperCase()
  const { summary, detail, error, isPending, refetch } = useStock(symbol)

  if (error instanceof ApiError && error.isNotFound) {
    return (
      <PageFrame>
        <StatusMessage title={`We don't list “${symbol}”`} action={<BrowseLink />}>
          Check the symbol, or pick a stock from the list.
        </StatusMessage>
      </PageFrame>
    )
  }
  if (isPending) return <DetailSkeleton />
  if (!summary) {
    return (
      <PageFrame>
        <StatusMessage
          tone="error"
          title={`Couldn't load ${symbol}`}
          action={<RetryButton onRetry={() => void refetch()} />}
        >
          Check your connection and try again.
        </StatusMessage>
      </PageFrame>
    )
  }
  // Keyed by symbol so hover state from one stock never shows on the next.
  return (
    <StockDetailView
      key={symbol}
      stock={summary}
      detail={detail}
      // The list had the stock, so the page stands; only the detail fields are missing.
      detailFailed={error !== null}
      onRetryDetail={() => void refetch()}
    />
  )
}

interface StockDetailViewProps {
  stock: StockSummary
  detail: StockDetail | undefined
  detailFailed: boolean
  onRetryDetail: () => void
}

function StockDetailView({ stock, detail, detailFailed, onRetryDetail }: StockDetailViewProps) {
  const [selection, setSelection] = useChartSelection()
  const history = useQuery(historyQuery(stock.symbol, selection))
  const [hovered, setHovered] = useState<HistoryPoint | null>(null)
  // "Now" for naming the window ("Today so far" is only that today). It moves on
  // with each fetch, which is as often as a name could change.
  const [openedAt] = useState(() => Date.now())
  const nowMs = Math.max(openedAt, history.dataUpdatedAt)
  const live = isLiveSelection(selection)
  // What the server served for this selection. While another range loads, `history.data`
  // is still the previous one: the chart shows it dimmed, but nothing may put a figure
  // from it under the new range's name.
  const served = history.isPlaceholderData ? undefined : history.data
  // Zooming by drag or double-click adds a history entry, so Back undoes it.
  function zoomTo(startMs: number, endMs: number, reachesNow: boolean) {
    const window = windowFromSelection(startMs, endMs, { reachesNow, nowMs: Date.now() })
    setSelection({ kind: 'custom', window }, { push: true })
  }
  function zoomOut() {
    setSelection(
      { kind: 'custom', window: zoomOutSelection(selection, Date.now()) },
      { push: true },
    )
  }

  const phrase =
    selection.kind === 'preset'
      ? RANGE_PHRASE[selection.range]
      : describeWindow(selection.window, nowMs, served).phrase

  return (
    <PageFrame>
      <title>{`${stock.symbol} · Sarwa`}</title>
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{stock.symbol}</h1>
          <p className="truncate text-muted">{stock.name}</p>
          <p className="mt-1 text-sm text-subtle">
            {stock.exchange} · {stock.sector}
          </p>
        </div>
        <StarButton symbol={stock.symbol} variant="labelled" />
      </header>

      <PriceHeader
        stock={stock}
        history={served}
        hovered={served ? hovered : null}
        phrase={phrase}
        live={live}
      />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <SegmentedControl
          label="Chart period"
          options={RANGE_OPTIONS}
          value={selection.kind === 'preset' ? selection.range : null}
          onChange={(range) => setSelection({ kind: 'preset', range })}
          layout="fill"
          className="basis-full sm:max-w-md sm:flex-1 sm:basis-auto"
        />
        <TimeRangePicker
          selection={selection}
          onChange={setSelection}
          served={served}
          nowMs={nowMs}
        />
      </div>
      <ChartPanel
        history={history.data}
        phrase={phrase}
        live={live}
        isUpdating={history.isPlaceholderData}
        error={history.error}
        onRetry={() => void history.refetch()}
        onHover={setHovered}
        onSelectRange={zoomTo}
        onZoomOut={zoomOut}
      />
      {/* Only where there is a mouse or pen: on touch a drag scrubs prices instead. */}
      <p className="mt-2 hidden text-xs text-subtle pointer-fine:block">
        Drag across the chart to zoom in, double-click to zoom out. Back undoes a zoom.
      </p>

      <StatsGrid
        stock={stock}
        history={served}
        detail={detail}
        detailFailed={detailFailed}
        onRetryDetail={onRetryDetail}
        periodLabel={selection.kind === 'preset' ? selection.range : 'Period'}
        live={live}
      />
      <p className="mt-6 text-xs text-subtle">
        Prices are simulated for demonstration and are not market data.
      </p>
    </PageFrame>
  )
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-10">
      <BackLink />
      {children}
    </article>
  )
}

/** Shown where the list and the detail are separate screens (small viewports). */
function BackLink() {
  return (
    <Link
      to="/"
      className="mb-4 -ml-1 inline-flex items-center gap-1 rounded-md py-1 pr-2 text-sm font-medium text-muted hover:text-fg lg:hidden"
    >
      <ChevronLeftIcon width={18} height={18} />
      All stocks
    </Link>
  )
}

function BrowseLink() {
  return (
    <Link to="/" className={statusActionClass}>
      Browse stocks
    </Link>
  )
}

function DetailSkeleton() {
  return (
    <PageFrame>
      <div role="status" aria-label="Loading stock">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="mt-2 h-5 w-48" />
        <Skeleton className="mt-8 h-12 w-56" />
        <Skeleton className="mt-8 h-72 rounded-xl sm:h-96" />
      </div>
    </PageFrame>
  )
}
