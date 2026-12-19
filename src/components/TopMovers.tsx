import type { StockSummary } from '@contract'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { ChangeText } from '@/components/ui/ChangeText'
import { Skeleton } from '@/components/ui/Skeleton'
import { Sparkline } from '@/components/ui/Sparkline'
import { useInView } from '@/hooks/useInView'
import { useStockList } from '@/hooks/useStockList'
import { useStockPrice } from '@/hooks/useStockPrice'
import { getChange } from '@/lib/change'
import { filterStocks } from '@/lib/filter'
import { LivePriceText } from './LivePriceText'

const MOVER_COUNT = 5

/** The day's biggest gainers and losers, from the same request as the stock list. */
export function TopMovers() {
  const { data: stocks } = useStockList()

  const movers = useMemo(() => {
    if (!stocks) return undefined
    return {
      gainers: filterStocks(stocks, { query: '', sort: 'gainers' }).slice(0, MOVER_COUNT),
      losers: filterStocks(stocks, { query: '', sort: 'losers' }).slice(0, MOVER_COUNT),
    }
  }, [stocks])

  return (
    <div className="mt-8 grid gap-8 xl:grid-cols-2">
      <MoverSection title="Top gainers" stocks={movers?.gainers} />
      <MoverSection title="Top losers" stocks={movers?.losers} />
    </div>
  )
}

function MoverSection({ title, stocks }: { title: string; stocks: StockSummary[] | undefined }) {
  return (
    <section aria-label={title}>
      <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <ul className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
        {stocks
          ? stocks.map((stock) => <MoverRow key={stock.symbol} stock={stock} />)
          : Array.from({ length: MOVER_COUNT }, (_, index) => (
              <li key={index} className="border-b border-line p-4 last:border-b-0">
                <Skeleton className="h-10" />
              </li>
            ))}
      </ul>
    </section>
  )
}

function MoverRow({ stock }: { stock: StockSummary }) {
  const { ref, inView } = useInView<HTMLLIElement>()
  const price = useStockPrice(stock, { live: inView })
  const change = getChange(price.price, stock.referencePrice)

  return (
    <li ref={ref} className="border-b border-line last:border-b-0">
      <Link
        to={`/stocks/${stock.symbol}`}
        className="flex items-center gap-4 px-4 py-3 -outline-offset-2 hover:bg-raised/60"
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{stock.symbol}</p>
          <p className="truncate text-sm text-muted">{stock.name}</p>
        </div>
        <Sparkline points={stock.sparkline} direction={change.direction} className="h-8 w-24" />
        <div className="flex w-24 shrink-0 flex-col items-end gap-1">
          <LivePriceText value={price} className="font-medium" />
          <ChangeText change={change} variant="pill" />
        </div>
      </Link>
    </li>
  )
}
