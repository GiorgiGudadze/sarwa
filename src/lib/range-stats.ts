import type { HistoryPoint } from '@contract'

export interface RangeStats {
  open: number
  high: number
  low: number
}

/** Open, high and low over a series of points, widened by the live price when given. */
export function getRangeStats(
  points: readonly HistoryPoint[],
  livePrice?: number,
): RangeStats | undefined {
  const first = points[0]
  if (!first) return undefined

  let high = livePrice ?? first.price
  let low = livePrice ?? first.price
  for (const point of points) {
    if (point.price > high) high = point.price
    if (point.price < low) low = point.price
  }
  return { open: first.price, high, low }
}
