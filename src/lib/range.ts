import { DEFAULT_RANGE, type Range, RANGES, rangeSchema } from '@contract'
import { parseTimePoint, timePointToParam } from './time-point'
import type { ChartSelection } from './time-window'

export const RANGE_OPTIONS = RANGES.map((range) => ({ value: range, label: range }))

/** How a change over each range is described: "+1.2% past week". */
export const RANGE_PHRASE: Record<Range, string> = {
  '1D': 'past day',
  '1W': 'past week',
  '1M': 'past month',
  '3M': 'past 3 months',
  '1Y': 'past year',
  '5Y': 'past 5 years',
}

const RANGE_PARAM = 'range'
const FROM_PARAM = 'from'
const TO_PARAM = 'to'

/**
 * The selection a URL describes: a custom window when both `from` and `to`
 * read as times, otherwise the preset in `range`, otherwise the default.
 * Whether a custom window can be served is checked when it is fetched.
 */
export function readSelection(params: URLSearchParams): ChartSelection {
  const from = parseTimePoint(params.get(FROM_PARAM) ?? '')
  const to = parseTimePoint(params.get(TO_PARAM) ?? '')
  if (from && to) return { kind: 'custom', window: { from, to } }
  const range = rangeSchema.safeParse(params.get(RANGE_PARAM))
  return { kind: 'preset', range: range.success ? range.data : DEFAULT_RANGE }
}

/** `params` with the selection written in, and the other kind's parameters removed. */
export function writeSelection(
  params: URLSearchParams,
  selection: ChartSelection,
): URLSearchParams {
  const updated = new URLSearchParams(params)
  updated.delete(RANGE_PARAM)
  updated.delete(FROM_PARAM)
  updated.delete(TO_PARAM)
  if (selection.kind === 'custom') {
    updated.set(FROM_PARAM, timePointToParam(selection.window.from))
    updated.set(TO_PARAM, timePointToParam(selection.window.to))
  } else if (selection.range !== DEFAULT_RANGE) {
    updated.set(RANGE_PARAM, selection.range)
  }
  return updated
}
