import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS, WEEK_MS } from './constants'

/**
 * One end of a custom chart window, as a person writes it and as the URL keeps it.
 *
 * - `now`: the present, which moves. A window ending now stays live.
 * - `ago`: a distance before now, like `15m ago`. Months and years are calendar ones.
 * - `at`: a fixed instant.
 */
export type TimePoint =
  { kind: 'now' } | { kind: 'ago'; amount: number; unit: TimeUnit } | { kind: 'at'; ms: number }

export type TimeUnit = 's' | 'm' | 'h' | 'd' | 'w' | 'mo' | 'y'

export const NOW: TimePoint = { kind: 'now' }

const UNIT_MS = {
  s: SECOND_MS,
  m: MINUTE_MS,
  h: HOUR_MS,
  d: DAY_MS,
  w: WEEK_MS,
} as const

const UNIT_NAMES: Record<TimeUnit, [singular: string, plural: string]> = {
  s: ['second', 'seconds'],
  m: ['minute', 'minutes'],
  h: ['hour', 'hours'],
  d: ['day', 'days'],
  w: ['week', 'weeks'],
  mo: ['month', 'months'],
  y: ['year', 'years'],
}

/** Every spelling a person might type, mapped to its unit. `m` is minutes; months are `mo`. */
const UNIT_ALIASES: Record<string, TimeUnit> = {
  s: 's',
  sec: 's',
  secs: 's',
  second: 's',
  seconds: 's',
  m: 'm',
  min: 'm',
  mins: 'm',
  minute: 'm',
  minutes: 'm',
  h: 'h',
  hr: 'h',
  hrs: 'h',
  hour: 'h',
  hours: 'h',
  d: 'd',
  day: 'd',
  days: 'd',
  w: 'w',
  wk: 'w',
  wks: 'w',
  week: 'w',
  weeks: 'w',
  mo: 'mo',
  mon: 'mo',
  month: 'mo',
  months: 'mo',
  y: 'y',
  yr: 'y',
  yrs: 'y',
  year: 'y',
  years: 'y',
}

const AGO = /^(\d+)\s*([a-z]+)\s+ago$/
const NOW_MINUS = /^now\s*-\s*(\d+)\s*([a-z]+)$/
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[ t](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
/** Epoch milliseconds, as the URL stores a fixed instant. Ten or more digits, so not a year. */
const EPOCH_MS = /^\d{10,}$/

/**
 * Reads a time as typed (`now`, `15m ago`, `2 hours ago`, `now-15m`,
 * `2026-12-19 09:30`, `2026-12-19`) or as kept in the URL (`now-15m`, epoch ms).
 * Dates are local time. Returns null for anything else, including impossible
 * dates like February 30th.
 */
export function parseTimePoint(input: string): TimePoint | null {
  const text = input.trim().toLowerCase()
  if (text === 'now') return NOW

  const relative = AGO.exec(text) ?? NOW_MINUS.exec(text)
  if (relative) {
    const amount = Number(relative[1])
    const unit = UNIT_ALIASES[relative[2] ?? '']
    if (!unit || amount <= 0) return null
    return { kind: 'ago', amount, unit }
  }

  if (EPOCH_MS.test(text)) return { kind: 'at', ms: Number(text) }

  const date = DATE_TIME.exec(text)
  if (date) {
    const part = (index: number) => Number(date[index] ?? 0)
    const year = part(1)
    const month = part(2)
    const day = part(3)
    const hour = part(4)
    const minute = part(5)
    const second = part(6)
    const value = new Date(year, month - 1, day, hour, minute, second)
    // Date rolls over silently (Feb 30th becomes March 2nd); reject instead.
    const exact =
      value.getFullYear() === year &&
      value.getMonth() === month - 1 &&
      value.getDate() === day &&
      value.getHours() === hour &&
      value.getMinutes() === minute &&
      value.getSeconds() === second
    return exact ? { kind: 'at', ms: value.getTime() } : null
  }
  return null
}

/** The instant a point stands for, given the current time. */
export function resolveTimePoint(point: TimePoint, nowMs: number): number {
  switch (point.kind) {
    case 'now':
      return nowMs
    case 'at':
      return point.ms
    case 'ago': {
      if (point.unit === 'mo' || point.unit === 'y') {
        const date = new Date(nowMs)
        if (point.unit === 'mo') date.setMonth(date.getMonth() - point.amount)
        else date.setFullYear(date.getFullYear() - point.amount)
        return date.getTime()
      }
      return nowMs - point.amount * UNIT_MS[point.unit]
    }
  }
}

/** The URL form: `now`, `now-15m`, or epoch milliseconds. `parseTimePoint` reads it back. */
export function timePointToParam(point: TimePoint): string {
  switch (point.kind) {
    case 'now':
      return 'now'
    case 'ago':
      return `now-${point.amount}${point.unit}`
    case 'at':
      return String(point.ms)
  }
}

/** The form shown in a From/To field: `now`, `15m ago`, `2026-12-19 09:30:00`. */
export function timePointToText(point: TimePoint): string {
  switch (point.kind) {
    case 'now':
      return 'now'
    case 'ago':
      return `${point.amount}${point.unit} ago`
    case 'at':
      return formatInputDateTime(point.ms)
  }
}

/** `15 minutes`, `1 hour`; or `hour` with `dropOne`, for "past hour". */
export function describeDistance(
  point: Extract<TimePoint, { kind: 'ago' }>,
  { dropOne = false } = {},
): string {
  const [singular, plural] = UNIT_NAMES[point.unit]
  if (point.amount !== 1) return `${point.amount} ${plural}`
  return dropOne ? singular : `1 ${singular}`
}

/**
 * A distance before now in the largest unit that divides it exactly, so a
 * shifted window reads `now-2h` rather than `now-7200s`.
 */
export function agoFromDuration(durationMs: number): TimePoint {
  const units = ['w', 'd', 'h', 'm', 's'] as const
  for (const unit of units) {
    const amount = durationMs / UNIT_MS[unit]
    if (Number.isInteger(amount) && amount > 0) return { kind: 'ago', amount, unit }
  }
  return { kind: 'ago', amount: Math.max(1, Math.round(durationMs / SECOND_MS)), unit: 's' }
}

/** `2026-12-19 09:30:05` in local time: the format the fields accept and show. */
export function formatInputDateTime(ms: number): string {
  const date = new Date(ms)
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}
