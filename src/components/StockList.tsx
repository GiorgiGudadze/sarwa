import { useDeferredValue, useMemo, useState } from 'react'
import { SearchIcon, StarIcon } from '@/components/ui/icons'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { RetryButton, StatusMessage } from '@/components/ui/StatusMessage'
import { useStockList } from '@/hooks/useStockList'
import { filterStocks, SORT_OPTIONS, type SortKey } from '@/lib/filter'
import { useWatchlistSymbols } from '@/stores/watchlist'
import { StockRow } from './StockRow'

type Scope = 'all' | 'watchlist'

/** The browsable list of stocks: search, All / Watchlist, sorting and the rows. */
export function StockList() {
  const { data: stocks, isPending, isError, refetch } = useStockList()
  const watchlist = useWatchlistSymbols()
  const [scope, setScope] = useState<Scope>('all')
  const [sort, setSort] = useState<SortKey>('symbol')
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)

  const visible = useMemo(
    () =>
      filterStocks(stocks ?? [], {
        query: deferredQuery,
        onlySymbols: scope === 'watchlist' ? watchlist : undefined,
        sort,
      }),
    [stocks, deferredQuery, scope, watchlist, sort],
  )

  return (
    // A size container: rows lay out by the list's width, which the user can change, not the window's.
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 border-b border-line p-3">
        <label className="relative block">
          <span className="sr-only">Search stocks</span>
          <SearchIcon
            width={18}
            height={18}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by symbol or company"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-line bg-canvas py-2 pr-3 pl-9 text-sm placeholder:text-subtle"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            label="Stocks to show"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'All' },
              { value: 'watchlist', label: `Watchlist (${watchlist.length})` },
            ]}
          />
          <Select label="Sort by" value={sort} onChange={setSort} options={SORT_OPTIONS} />
        </div>
      </div>

      {/* Space for the scrollbar is kept even when the rows fit, so they never shift sideways. */}
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
        {isPending ? (
          <StockListSkeleton />
        ) : isError ? (
          <StatusMessage
            tone="error"
            title="Couldn't load stocks"
            action={<RetryButton onRetry={() => void refetch()} />}
          >
            Check your connection and try again.
          </StatusMessage>
        ) : visible.length === 0 ? (
          <EmptyList
            scope={scope}
            query={deferredQuery.trim()}
            hasWatchlist={watchlist.length > 0}
          />
        ) : (
          <ul aria-label={scope === 'watchlist' ? 'Watchlist' : 'All stocks'}>
            {visible.map((stock) => (
              <StockRow key={stock.symbol} stock={stock} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function EmptyList({
  scope,
  query,
  hasWatchlist,
}: {
  scope: Scope
  query: string
  hasWatchlist: boolean
}) {
  if (scope === 'watchlist' && !hasWatchlist) {
    return (
      <StatusMessage title="Your watchlist is empty" icon={<StarIcon width={28} height={28} />}>
        Tap the star next to any stock to keep it here.
      </StatusMessage>
    )
  }
  return (
    <StatusMessage title="No matches">
      {query
        ? `Nothing ${scope === 'watchlist' ? 'in your watchlist ' : ''}matches “${query}”.`
        : 'There are no stocks to show.'}
    </StatusMessage>
  )
}

function StockListSkeleton() {
  return (
    <div role="status" aria-label="Loading stocks">
      {Array.from({ length: 10 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Skeleton className="size-6 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-3 w-36" />
          </div>
          <div className="flex flex-col items-end gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-12" />
          </div>
        </div>
      ))}
    </div>
  )
}
