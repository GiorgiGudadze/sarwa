import { MAX_LOOKBACK_MS, MIN_WINDOW_MS, type Range } from '@contract'
import { DAY_MS, HOUR_MS } from './constants'
import { formatTimestamp, type TimePrecision } from './format'
import {
  agoFromDuration,
  describeDistance,
  NOW,
  resolveTimePoint,
  type TimePoint,
  timePointToParam,
} from './time-point'

/** A custom chart window. It is live (follows new prices) when it ends `now`. */
export interface TimeWindow {
  from: TimePoint
  to: TimePoint
}

/** What the chart shows: one of the preset periods, or a window the user chose. */
export type ChartSelection =
  { kind: 'preset'; range: Range } | { kind: 'custom'; window: TimeWindow }

/** Whether the chart should keep extending with live prices. */
export function isLiveSelection(selection: ChartSelection): boolean {
  return selection.kind === 'preset' || selection.window.to.kind === 'now'
}

type AgoPoint = Extract<TimePoint, { kind: 'ago' }>

/** A distance before now, as a time point. */
const ago = (amount: number, unit: AgoPoint['unit']): AgoPoint => ({ kind: 'ago', amount, unit })

/** The window a preset covers, to start the custom fields from something familiar. */
export const PRESET_WINDOWS: Record<Range, TimeWindow> = {
  '1D': { from: ago(1, 'd'), to: NOW },
  '1W': { from: ago(1, 'w'), to: NOW },
  '1M': { from: ago(30, 'd'), to: NOW },
  '3M': { from: ago(90, 'd'), to: NOW },
  '1Y': { from: ago(1, 'y'), to: NOW },
  '5Y': { from: ago(5, 'y'), to: NOW },
}

export interface QuickRange {
  label: string
  /** How a change over it is described: "past 15 minutes". */
  phrase: string
  /** Extra text the search matches, such as `15m`. */
  keywords: string
  /** The window, worked out when picked: "Today so far" depends on when that is. */
  window: (nowMs: number) => TimeWindow
}

function lastQuickRange(amount: number, unit: AgoPoint['unit']): QuickRange {
  const from = ago(amount, unit)
  return {
    label: `Last ${describeDistance(from)}`,
    phrase: `past ${describeDistance(from, { dropOne: true })}`,
    keywords: `${amount}${unit}`,
    window: () => ({ from, to: NOW }),
  }
}

function startOfDay(ms: number, daysBack = 0): number {
  const date = new Date(ms)
  date.setHours(0, 0, 0, 0)
  // setDate rather than subtracting 24 hours, so a daylight-saving day is still one day.
  date.setDate(date.getDate() - daysBack)
  return date.getTime()
}

export const QUICK_RANGES: readonly QuickRange[] = [
  lastQuickRange(5, 'm'),
  lastQuickRange(15, 'm'),
  lastQuickRange(30, 'm'),
  lastQuickRange(1, 'h'),
  lastQuickRange(3, 'h'),
  lastQuickRange(6, 'h'),
  lastQuickRange(12, 'h'),
  lastQuickRange(24, 'h'),
  lastQuickRange(2, 'd'),
  lastQuickRange(7, 'd'),
  lastQuickRange(30, 'd'),
  lastQuickRange(90, 'd'),
  lastQuickRange(1, 'y'),
  lastQuickRange(2, 'y'),
  lastQuickRange(5, 'y'),
  {
    label: 'Today so far',
    phrase: 'today so far',
    keywords: 'today',
    window: (nowMs) => ({ from: { kind: 'at', ms: startOfDay(nowMs) }, to: NOW }),
  },
  {
    label: 'Yesterday',
    phrase: 'yesterday',
    keywords: 'yesterday',
    window: (nowMs) => ({
      from: { kind: 'at', ms: startOfDay(nowMs, 1) },
      to: { kind: 'at', ms: startOfDay(nowMs) },
    }),
  },
]

/** Quick ranges whose label or keywords contain `query`, ignoring case and spaces. */
export function filterQuickRanges(query: string): readonly QuickRange[] {
  const needle = query.toLowerCase().replace(/\s+/g, '')
  if (!needle) return QUICK_RANGES
  return QUICK_RANGES.filter((range) =>
    `${range.label}${range.keywords}`.toLowerCase().replace(/\s+/g, '').includes(needle),
  )
}

export type WindowCheck =
  { ok: true; from: number; to: number } | { ok: false; field: 'from' | 'to'; message: string }

/** Whether the server will serve `window` at `nowMs`, and if not, which field to fix. */
export function checkWindow(window: TimeWindow, nowMs: number): WindowCheck {
  const from = resolveTimePoint(window.from, nowMs)
  const to = resolveTimePoint(window.to, nowMs)
  // A distance too large for a date ("now-99999999999999999999y") resolves to NaN,
  // which every comparison below would let through.
  if (!Number.isFinite(to)) {
    return { ok: false, field: 'to', message: 'History goes back ten years.' }
  }
  if (!Number.isFinite(from)) {
    return { ok: false, field: 'from', message: 'History goes back ten years.' }
  }
  if (to > nowMs) return { ok: false, field: 'to', message: 'To cannot be in the future.' }
  if (from < nowMs - MAX_LOOKBACK_MS) {
    return { ok: false, field: 'from', message: 'History goes back ten years.' }
  }
  if (to - from < MIN_WINDOW_MS) {
    return { ok: false, field: 'from', message: 'From must be at least a minute before To.' }
  }
  return { ok: true, from, to }
}

/**
 * A window that reaches now becomes live again: it ends `now` and starts a
 * fixed distance before it, rather than at a fixed instant.
 */
function toWindow(from: number, to: number, nowMs: number): TimeWindow {
  const earliest = nowMs - MAX_LOOKBACK_MS
  const span = to - from
  if (to >= nowMs) return { from: agoFromDuration(Math.min(span, MAX_LOOKBACK_MS)), to: NOW }
  if (from < earliest) {
    return { from: { kind: 'at', ms: earliest }, to: { kind: 'at', ms: earliest + span } }
  }
  return { from: { kind: 'at', ms: from }, to: { kind: 'at', ms: to } }
}

/**
 * The window of the same length just before (-1) or after (+1) the given one.
 * Moving later to within half a window of now goes live again (ending now),
 * rather than stopping a few seconds short because time passed between clicks.
 */
export function shiftWindow(
  from: number,
  to: number,
  direction: -1 | 1,
  nowMs: number,
): TimeWindow {
  const span = to - from
  const shiftedTo = to + direction * span
  if (direction === 1 && nowMs - shiftedTo < span / 2) return toWindow(nowMs - span, nowMs, nowMs)
  return toWindow(from + direction * span, shiftedTo, nowMs)
}

/** A window twice as long around the same middle, kept within now and ten years back. */
export function zoomOutWindow(from: number, to: number, nowMs: number): TimeWindow {
  const span = to - from
  const middle = from + span / 2
  const zoomedTo = Math.min(middle + span, nowMs)
  return toWindow(Math.max(zoomedTo - 2 * span, nowMs - MAX_LOOKBACK_MS), zoomedTo, nowMs)
}

/**
 * The window for a span dragged across the chart. Fixed at both ends, unless
 * the drag reached the newest point of a live chart: then it runs to `now` and
 * stays live. A span shorter than the server's minimum is widened around its middle.
 */
export function windowFromSelection(
  startMs: number,
  endMs: number,
  { reachesNow, nowMs }: { reachesNow: boolean; nowMs: number },
): TimeWindow {
  let from = Math.min(startMs, endMs)
  let to = Math.max(startMs, endMs)
  if (reachesNow)
    return { from: { kind: 'at', ms: Math.min(from, nowMs - MIN_WINDOW_MS) }, to: NOW }
  if (to - from < MIN_WINDOW_MS) {
    const middle = (from + to) / 2
    to = Math.min(middle + MIN_WINDOW_MS / 2, nowMs)
    from = to - MIN_WINDOW_MS
  }
  return { from: { kind: 'at', ms: Math.round(from) }, to: { kind: 'at', ms: Math.round(to) } }
}

/**
 * Twice the selection on screen. A window relative to now doubles its own
 * distance (1W becomes the last 2 weeks), so it keeps a round name; any other
 * window doubles around its middle. Never reaches past the oldest history.
 */
export function zoomOutSelection(selection: ChartSelection, nowMs: number): TimeWindow {
  const window = selection.kind === 'custom' ? selection.window : PRESET_WINDOWS[selection.range]
  if (window.to.kind === 'now' && window.from.kind === 'ago') {
    const doubled: TimeWindow = { from: ago(window.from.amount * 2, window.from.unit), to: NOW }
    if (resolveTimePoint(doubled.from, nowMs) >= nowMs - MAX_LOOKBACK_MS) return doubled
    return { from: ago(Math.floor(MAX_LOOKBACK_MS / DAY_MS), 'd'), to: NOW }
  }
  const check = checkWindow(window, nowMs)
  return check.ok ? zoomOutWindow(check.from, check.to, nowMs) : window
}

/** Whether two windows are written the same way. */
export function sameWindow(a: TimeWindow, b: TimeWindow): boolean {
  return (
    timePointToParam(a.from) === timePointToParam(b.from) &&
    timePointToParam(a.to) === timePointToParam(b.to)
  )
}

/** How precisely a point's time needs printing for points on a window of this length to differ. */
export function precisionForSpan(spanMs: number): TimePrecision {
  if (spanMs <= 2 * HOUR_MS) return 'timeSeconds'
  if (spanMs <= 36 * HOUR_MS) return 'time'
  if (spanMs <= 200 * DAY_MS) return 'dayTime'
  return 'date'
}

/**
 * How a custom window is named: a `label` for the picker's button ("Last 15
 * minutes", "Since Dec 12, 9:00 AM") and a `phrase` for the change beside the
 * price ("past 15 minutes"). `nowMs` decides whether it is one of the quick
 * ranges: "Today so far" starts at today's midnight, whichever day today is.
 * Windows with an end relative to now that is not now need the instants the
 * server served (`served`) to be named exactly.
 */
export function describeWindow(
  window: TimeWindow,
  nowMs: number,
  served?: { from: number; to: number },
): { label: string; phrase: string } {
  const quick = QUICK_RANGES.find((range) => sameWindow(range.window(nowMs), window))
  if (quick) return { label: quick.label, phrase: quick.phrase }

  const { from, to } = window
  if (to.kind === 'now' && from.kind === 'ago') {
    return {
      label: `Last ${describeDistance(from)}`,
      phrase: `past ${describeDistance(from, { dropOne: true })}`,
    }
  }
  if (to.kind === 'now' && from.kind === 'at') {
    const start = formatTimestamp(from.ms, 'dayTime')
    return { label: `Since ${start}`, phrase: `since ${start}` }
  }
  const fromMs = from.kind === 'at' ? from.ms : served?.from
  const toMs = to.kind === 'at' ? to.ms : served?.to
  const label =
    fromMs === undefined || toMs === undefined ? 'Custom range' : formatSpan(fromMs, toMs)
  return { label, phrase: label }
}

/** `Dec 12, 9:00 AM – Dec 14, 5:30 PM`, or `Dec 19, 5:16 PM – 5:24 PM` within one day. */
function formatSpan(fromMs: number, toMs: number): string {
  const sameDay = new Date(fromMs).toDateString() === new Date(toMs).toDateString()
  return `${formatTimestamp(fromMs, 'dayTime')} – ${formatTimestamp(toMs, sameDay ? 'time' : 'dayTime')}`
}
