import { MAX_LOOKBACK_MS } from '@contract'
import { describe, expect, it } from 'vitest'
import { NOW as NOW_POINT, type TimePoint } from './time-point'
import {
  checkWindow,
  describeWindow,
  filterQuickRanges,
  isLiveSelection,
  precisionForSpan,
  QUICK_RANGES,
  shiftWindow,
  windowFromSelection,
  zoomOutSelection,
  zoomOutWindow,
} from './time-window'

const NOW = new Date(2026, 11, 19, 16, 42, 46).getTime()
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const at = (ms: number): TimePoint => ({ kind: 'at', ms })
const ago = (amount: number, unit: 'm' | 'h' | 'd'): TimePoint => ({ kind: 'ago', amount, unit })

describe('quick ranges', () => {
  it('are found by label or by their short form', () => {
    expect(filterQuickRanges('hour').map((range) => range.label)).toEqual([
      'Last 1 hour',
      'Last 3 hours',
      'Last 6 hours',
      'Last 12 hours',
      'Last 24 hours',
    ])
    expect(filterQuickRanges('15m').map((range) => range.label)).toEqual(['Last 15 minutes'])
    expect(filterQuickRanges('  ')).toBe(QUICK_RANGES)
    expect(filterQuickRanges('fortnight')).toEqual([])
  })

  it('work out "today" and "yesterday" from the time they are picked', () => {
    const midnight = new Date(2026, 11, 19).getTime()
    const today = QUICK_RANGES.find((range) => range.label === 'Today so far')!.window(NOW)
    expect(today).toEqual({ from: at(midnight), to: NOW_POINT })
    const yesterday = QUICK_RANGES.find((range) => range.label === 'Yesterday')!.window(NOW)
    expect(yesterday).toEqual({ from: at(new Date(2026, 11, 18).getTime()), to: at(midnight) })
  })
})

describe('checkWindow', () => {
  it('accepts a window the server will serve, with its instants', () => {
    expect(checkWindow({ from: ago(15, 'm'), to: NOW_POINT }, NOW)).toEqual({
      ok: true,
      from: NOW - 15 * MINUTE,
      to: NOW,
    })
  })

  it('points at the field to fix', () => {
    expect(checkWindow({ from: ago(1, 'h'), to: at(NOW + HOUR) }, NOW)).toMatchObject({
      ok: false,
      field: 'to',
    })
    expect(
      checkWindow({ from: at(NOW - MAX_LOOKBACK_MS - HOUR), to: NOW_POINT }, NOW),
    ).toMatchObject({ ok: false, field: 'from' })
    // Too far back to be a date at all.
    expect(
      checkWindow({ from: { kind: 'ago', amount: 1e20, unit: 'y' }, to: NOW_POINT }, NOW),
    ).toEqual({
      ok: false,
      field: 'from',
      message: 'History goes back ten years.',
    })
    expect(checkWindow({ from: at(NOW - 30_000), to: NOW_POINT }, NOW)).toMatchObject({
      ok: false,
      field: 'from',
      message: 'From must be at least a minute before To.',
    })
    expect(checkWindow({ from: ago(1, 'h'), to: ago(2, 'h') }, NOW)).toMatchObject({ ok: false })
  })
})

describe('shiftWindow', () => {
  it('moves back by the window length, to fixed instants', () => {
    expect(shiftWindow(NOW - HOUR, NOW, -1, NOW)).toEqual({
      from: at(NOW - 2 * HOUR),
      to: at(NOW - HOUR),
    })
  })

  it('turns live again when moved forward into now', () => {
    expect(shiftWindow(NOW - 3 * HOUR, NOW - 2 * HOUR, 1, NOW)).toEqual({
      from: at(NOW - 2 * HOUR),
      to: at(NOW - HOUR),
    })
    expect(shiftWindow(NOW - 90 * MINUTE, NOW - 30 * MINUTE, 1, NOW)).toEqual({
      from: ago(1, 'h'),
      to: NOW_POINT,
    })
  })

  it('goes live when moved later to just short of now, as after a pause between clicks', () => {
    expect(shiftWindow(NOW - 2 * HOUR - 30_000, NOW - HOUR - 30_000, 1, NOW)).toEqual({
      from: ago(1, 'h'),
      to: NOW_POINT,
    })
  })

  it('stops at the oldest history', () => {
    const shifted = shiftWindow(
      NOW - MAX_LOOKBACK_MS + HOUR,
      NOW - MAX_LOOKBACK_MS + 3 * HOUR,
      -1,
      NOW,
    )
    expect(shifted).toEqual({
      from: at(NOW - MAX_LOOKBACK_MS),
      to: at(NOW - MAX_LOOKBACK_MS + 2 * HOUR),
    })
  })
})

describe('zoomOutWindow', () => {
  it('doubles the window around its middle', () => {
    expect(zoomOutWindow(NOW - 4 * HOUR, NOW - 2 * HOUR, NOW)).toEqual({
      from: at(NOW - 5 * HOUR),
      to: at(NOW - HOUR),
    })
  })

  it('keeps a live window live, growing it into the past', () => {
    expect(zoomOutWindow(NOW - HOUR, NOW, NOW)).toEqual({ from: ago(2, 'h'), to: NOW_POINT })
  })
})

describe('zoomOutSelection', () => {
  it('doubles a preset or relative window by name', () => {
    expect(zoomOutSelection({ kind: 'preset', range: '1W' }, NOW)).toEqual({
      from: { kind: 'ago', amount: 2, unit: 'w' },
      to: NOW_POINT,
    })
    expect(
      zoomOutSelection({ kind: 'custom', window: { from: ago(15, 'm'), to: NOW_POINT } }, NOW),
    ).toEqual({ from: ago(30, 'm'), to: NOW_POINT })
  })

  it('stops at the oldest history', () => {
    expect(zoomOutSelection({ kind: 'preset', range: '5Y' }, NOW)).toEqual({
      from: { kind: 'ago', amount: 10, unit: 'y' },
      to: NOW_POINT,
    })
    const sixYears = { from: { kind: 'ago', amount: 6, unit: 'y' } as const, to: NOW_POINT }
    expect(zoomOutSelection({ kind: 'custom', window: sixYears }, NOW)).toEqual({
      from: ago(3652, 'd'),
      to: NOW_POINT,
    })
  })

  it('doubles a fixed window around its middle', () => {
    const window = { from: at(NOW - 4 * HOUR), to: at(NOW - 2 * HOUR) }
    expect(zoomOutSelection({ kind: 'custom', window }, NOW)).toEqual({
      from: at(NOW - 5 * HOUR),
      to: at(NOW - HOUR),
    })
  })
})

describe('windowFromSelection', () => {
  const options = { reachesNow: false, nowMs: NOW }

  it('fixes both ends, whichever way the drag went', () => {
    const fixed = { from: at(NOW - 3 * HOUR), to: at(NOW - HOUR) }
    expect(windowFromSelection(NOW - 3 * HOUR, NOW - HOUR, options)).toEqual(fixed)
    expect(windowFromSelection(NOW - HOUR, NOW - 3 * HOUR, options)).toEqual(fixed)
  })

  it('stays live when the drag reaches the newest point of a live chart', () => {
    expect(windowFromSelection(NOW - HOUR, NOW - 2000, { reachesNow: true, nowMs: NOW })).toEqual({
      from: at(NOW - HOUR),
      to: NOW_POINT,
    })
  })

  it('widens a span shorter than a minute around its middle, never past now', () => {
    expect(windowFromSelection(NOW - HOUR, NOW - HOUR + 20_000, options)).toEqual({
      from: at(NOW - HOUR - 20_000),
      to: at(NOW - HOUR + 40_000),
    })
    expect(windowFromSelection(NOW - 10_000, NOW - 5_000, options)).toEqual({
      from: at(NOW - MINUTE),
      to: at(NOW),
    })
  })
})

describe('describeWindow', () => {
  it('names quick and relative windows in words', () => {
    expect(describeWindow({ from: ago(15, 'm'), to: NOW_POINT }, NOW)).toEqual({
      label: 'Last 15 minutes',
      phrase: 'past 15 minutes',
    })
    expect(describeWindow({ from: ago(1, 'h'), to: NOW_POINT }, NOW)).toEqual({
      label: 'Last 1 hour',
      phrase: 'past hour',
    })
    expect(describeWindow({ from: ago(45, 'm'), to: NOW_POINT }, NOW)).toEqual({
      label: 'Last 45 minutes',
      phrase: 'past 45 minutes',
    })
  })

  it('names fixed windows by their ends', () => {
    const from = new Date(2026, 11, 12, 9, 0).getTime()
    const to = new Date(2026, 11, 14, 17, 30).getTime()
    expect(describeWindow({ from: at(from), to: at(to) }, NOW).label).toBe(
      'Dec 12, 9:00 AM – Dec 14, 5:30 PM',
    )
    expect(describeWindow({ from: at(from), to: NOW_POINT }, NOW).phrase).toBe(
      'since Dec 12, 9:00 AM',
    )
    // Within one day, the date is not repeated.
    expect(describeWindow({ from: at(from), to: at(from + 2 * HOUR) }, NOW).label).toBe(
      'Dec 12, 9:00 AM – 11:00 AM',
    )
    // An end relative to now needs the instants the server served.
    expect(describeWindow({ from: ago(2, 'h'), to: ago(1, 'h') }, NOW).label).toBe('Custom range')
    expect(describeWindow({ from: ago(2, 'h'), to: ago(1, 'h') }, NOW, { from, to }).label).toBe(
      'Dec 12, 9:00 AM – Dec 14, 5:30 PM',
    )
  })

  it('names the quick ranges that depend on the day, on that day only', () => {
    const pick = (label: string) => {
      const range = QUICK_RANGES.find((item) => item.label === label)
      if (!range) throw new Error(`No quick range called ${label}`)
      return range.window(NOW)
    }
    expect(describeWindow(pick('Today so far'), NOW)).toEqual({
      label: 'Today so far',
      phrase: 'today so far',
    })
    expect(describeWindow(pick('Yesterday'), NOW).label).toBe('Yesterday')

    // The next day the same window is no longer today: it is named by its start.
    expect(describeWindow(pick('Today so far'), NOW + 24 * HOUR).label).toBe(
      'Since Dec 19, 12:00 AM',
    )
    expect(describeWindow(pick('Yesterday'), NOW + 24 * HOUR).label).toBe(
      'Dec 18, 12:00 AM – Dec 19, 12:00 AM',
    )
  })
})

describe('isLiveSelection', () => {
  it('is live for presets and windows that end now', () => {
    expect(isLiveSelection({ kind: 'preset', range: '1W' })).toBe(true)
    expect(isLiveSelection({ kind: 'custom', window: { from: ago(1, 'h'), to: NOW_POINT } })).toBe(
      true,
    )
    expect(
      isLiveSelection({ kind: 'custom', window: { from: ago(2, 'h'), to: ago(1, 'h') } }),
    ).toBe(false)
  })
})

describe('precisionForSpan', () => {
  it('prints seconds for short windows and dates for long ones', () => {
    expect(precisionForSpan(15 * MINUTE)).toBe('timeSeconds')
    expect(precisionForSpan(24 * HOUR)).toBe('time')
    expect(precisionForSpan(7 * 24 * HOUR)).toBe('dayTime')
    expect(precisionForSpan(365 * 24 * HOUR)).toBe('date')
  })
})
