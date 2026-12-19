import { API_PREFIX, historySchema } from '@contract'
import { queryOptions } from '@tanstack/react-query'
import { MINUTE_MS, SECOND_MS } from '@/lib/constants'
import { timePointToParam } from '@/lib/time-point'
import { type ChartSelection, checkWindow, isLiveSelection } from '@/lib/time-window'
import { ApiError, getJson } from './http'
import { stockKeys } from './stocks'

/** A stable key for a selection: the preset, or the window as written (`now-15m~now`). */
function selectionKey(selection: ChartSelection): string {
  if (selection.kind === 'preset') return selection.range
  const { from, to } = selection.window
  return `${timePointToParam(from)}~${timePointToParam(to)}`
}

/** History that cannot change (a window in the past) or need not be exact to the second. */
const SETTLED_STALE_MS = 5 * MINUTE_MS
/** A live chart with a step shorter than this still asks only this often. */
const MIN_REFRESH_MS = 10 * SECOND_MS

/**
 * How often a live window is fetched again, given the step between its points.
 *
 * Live ticks only extend the newest point. Without a refetch the window's
 * start would stay where it was when first fetched, and "past 5 minutes" would
 * cover more and more. Once per step slides it by one point each time.
 */
export function historyRefreshMs(stepMs: number): number {
  return Math.max(stepMs, MIN_REFRESH_MS)
}

export const historyQuery = (symbol: string, selection: ChartSelection) => {
  const live = isLiveSelection(selection)
  return queryOptions({
    queryKey: stockKeys.history(symbol, selectionKey(selection)),
    queryFn: ({ signal }) => {
      const path = `${API_PREFIX}/stocks/${encodeURIComponent(symbol)}/history`
      if (selection.kind === 'preset') {
        return getJson(`${path}?range=${selection.range}`, historySchema, signal)
      }
      // A window relative to now is pinned to instants at the moment it is fetched.
      const window = checkWindow(selection.window, Date.now())
      if (!window.ok) {
        // The same answer the server would give, without the round trip.
        throw new ApiError(400, 'invalid_window', window.message)
      }
      return getJson(`${path}?from=${window.from}&to=${window.to}`, historySchema, signal)
    },
    // A live window is out of date as soon as it is a step old, so coming back
    // to it (from another range, or another tab) fetches it again.
    staleTime: (query) =>
      live ? Math.min(query.state.data?.stepMs ?? 0, SETTLED_STALE_MS) : SETTLED_STALE_MS,
    refetchInterval: (query) =>
      live && query.state.data ? historyRefreshMs(query.state.data.stepMs) : false,
    // While another range loads, keep showing the one on screen (same stock only).
    placeholderData: (previous) => (previous?.symbol === symbol ? previous : undefined),
  })
}
