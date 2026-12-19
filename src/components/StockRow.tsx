import type { StockSummary } from '@contract'
import { memo } from 'react'
import { NavLink, useLocation } from 'react-router'
import { ChangeText } from '@/components/ui/ChangeText'
import { Sparkline } from '@/components/ui/Sparkline'
import { useInView } from '@/hooks/useInView'
import { useStockPrice } from '@/hooks/useStockPrice'
import { getChange } from '@/lib/change'
import { LivePriceText } from './LivePriceText'
import { StarButton } from './StarButton'

export const StockRow = memo(function StockRow({ stock }: { stock: StockSummary }) {
  // Only rows on screen hold a live subscription.
  const { ref, inView } = useInView<HTMLLIElement>()
  const price = useStockPrice(stock, { live: inView })
  const change = getChange(price.price, stock.referencePrice)
  // Carry view options (the chart range) over when moving between stocks.
  const { search } = useLocation()

  return (
    <li
      ref={ref}
      className="flex items-center border-b border-line pl-1 hover:bg-raised/60 has-aria-[current=page]:bg-raised"
    >
      <StarButton symbol={stock.symbol} />
      <NavLink
        to={{ pathname: `/stocks/${stock.symbol}`, search }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-3 pr-4 pl-1 -outline-offset-2"
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{stock.symbol}</p>
          <p className="truncate text-sm text-muted">{stock.name}</p>
        </div>
        <Sparkline
          points={stock.sparkline}
          direction={change.direction}
          className="hidden h-8 w-20 shrink-0 @min-[360px]:block"
        />
        <div className="flex w-24 shrink-0 flex-col items-end gap-1">
          <LivePriceText value={price} className="font-medium" />
          <ChangeText change={change} variant="pill" />
        </div>
      </NavLink>
    </li>
  )
})
