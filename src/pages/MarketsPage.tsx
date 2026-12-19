import { TopMovers } from '@/components/TopMovers'

/** The landing page beside the list: the day's biggest movers in each direction. */
export function MarketsPage() {
  return (
    <div className="mx-auto max-w-5xl p-6 lg:p-10">
      <title>Markets · Sarwa</title>
      <h1 className="text-2xl font-semibold">Markets</h1>
      <p className="mt-1 text-muted">
        Today's biggest moves. Pick a stock from the list to see its chart.
      </p>
      <TopMovers />
    </div>
  )
}
