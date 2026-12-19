import { describe, expect, it } from 'vitest'
import {
  agoFromDuration,
  formatInputDateTime,
  parseTimePoint,
  resolveTimePoint,
  timePointToParam,
  timePointToText,
} from './time-point'

const NOW = new Date(2026, 11, 19, 16, 42, 46).getTime()
const MINUTE = 60_000

describe('parseTimePoint', () => {
  it('reads now and distances before it, however they are spelled', () => {
    expect(parseTimePoint(' Now ')).toEqual({ kind: 'now' })
    for (const text of ['15m ago', '15 min ago', '15 minutes ago', 'now-15m', 'now - 15 mins']) {
      expect(parseTimePoint(text), text).toEqual({ kind: 'ago', amount: 15, unit: 'm' })
    }
    expect(parseTimePoint('1 hour ago')).toEqual({ kind: 'ago', amount: 1, unit: 'h' })
    expect(parseTimePoint('3mo ago')).toEqual({ kind: 'ago', amount: 3, unit: 'mo' })
    expect(parseTimePoint('2 years ago')).toEqual({ kind: 'ago', amount: 2, unit: 'y' })
  })

  it('reads local dates, with or without a time', () => {
    expect(parseTimePoint('2026-12-19 09:30')).toEqual({
      kind: 'at',
      ms: new Date(2026, 11, 19, 9, 30).getTime(),
    })
    expect(parseTimePoint('2026-12-19 09:30:15')).toEqual({
      kind: 'at',
      ms: new Date(2026, 11, 19, 9, 30, 15).getTime(),
    })
    expect(parseTimePoint('2026-12-19')).toEqual({
      kind: 'at',
      ms: new Date(2026, 11, 19).getTime(),
    })
  })

  it('reads the epoch milliseconds the URL keeps', () => {
    expect(parseTimePoint(String(NOW))).toEqual({ kind: 'at', ms: NOW })
  })

  it.each(['', 'yesterday-ish', '15 fortnights ago', '0m ago', '2026-02-30', '2026-12-19 25:00'])(
    'rejects %j',
    (text) => {
      expect(parseTimePoint(text)).toBeNull()
    },
  )
})

describe('resolveTimePoint', () => {
  it('turns each kind of point into an instant', () => {
    expect(resolveTimePoint({ kind: 'now' }, NOW)).toBe(NOW)
    expect(resolveTimePoint({ kind: 'at', ms: 5 }, NOW)).toBe(5)
    expect(resolveTimePoint({ kind: 'ago', amount: 15, unit: 'm' }, NOW)).toBe(NOW - 15 * MINUTE)
  })

  it('counts months and years on the calendar', () => {
    expect(resolveTimePoint({ kind: 'ago', amount: 1, unit: 'mo' }, NOW)).toBe(
      new Date(2026, 10, 19, 16, 42, 46).getTime(),
    )
    expect(resolveTimePoint({ kind: 'ago', amount: 2, unit: 'y' }, NOW)).toBe(
      new Date(2024, 11, 19, 16, 42, 46).getTime(),
    )
  })
})

describe('writing a point back', () => {
  it('round-trips through the URL form', () => {
    for (const text of ['now', '15m ago', '3mo ago', String(NOW)]) {
      const point = parseTimePoint(text)!
      expect(parseTimePoint(timePointToParam(point))).toEqual(point)
    }
  })

  it('shows a point the way a person would type it', () => {
    expect(timePointToText({ kind: 'now' })).toBe('now')
    expect(timePointToText({ kind: 'ago', amount: 15, unit: 'm' })).toBe('15m ago')
    expect(timePointToText({ kind: 'at', ms: NOW })).toBe('2026-12-19 16:42:46')
    expect(parseTimePoint(formatInputDateTime(NOW))).toEqual({ kind: 'at', ms: NOW })
  })

  it('names a duration in the largest unit that fits exactly', () => {
    expect(agoFromDuration(2 * 60 * MINUTE)).toEqual({ kind: 'ago', amount: 2, unit: 'h' })
    expect(agoFromDuration(14 * 24 * 60 * MINUTE)).toEqual({ kind: 'ago', amount: 2, unit: 'w' })
    expect(agoFromDuration(90 * MINUTE)).toEqual({ kind: 'ago', amount: 90, unit: 'm' })
  })
})
