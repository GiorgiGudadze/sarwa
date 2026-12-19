import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { readSelection, writeSelection } from '@/lib/range'
import type { ChartSelection } from '@/lib/time-window'

export type SetChartSelection = (selection: ChartSelection, options?: { push?: boolean }) => void

/**
 * What the chart shows, kept in the URL (`?range=1W`, or
 * `?from=now-15m&to=now`) so a view can be linked to and survives a reload.
 * Changes replace the history entry, so flipping between ranges does not fill
 * the back button; pass `push` for a zoom the user may want to undo with Back.
 */
export function useChartSelection(): [ChartSelection, SetChartSelection] {
  const [params, setParams] = useSearchParams()
  const setSelection = useCallback<SetChartSelection>(
    (next, { push = false } = {}) =>
      setParams((previous) => writeSelection(previous, next), { replace: !push }),
    [setParams],
  )
  return [readSelection(params), setSelection]
}
