const LOCALE = 'en-US'

const price = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD' })
const signedPrice = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero',
})
const signedPercent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})
const compactCurrency = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
})

/** `1234.5` → `$1,234.50` */
export const formatPrice = (value: number): string => price.format(value)

/** `1.5` → `+$1.50`, `-1.5` → `-$1.50` */
export const formatSignedPrice = (value: number): string => signedPrice.format(value)

/** `0.0123` → `+1.23%` */
export const formatSignedPercent = (ratio: number): string => signedPercent.format(ratio)

/** `3.85e12` → `$3.85T` */
export const formatCompactCurrency = (value: number): string => compactCurrency.format(value)

const timeOfDay = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' })
const timeWithSeconds = new Intl.DateTimeFormat(LOCALE, {
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
})
const dayAndTime = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
const calendarDate = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

/** How precisely to print a timestamp: pick the coarsest that still tells points apart. */
export type TimePrecision = 'timeSeconds' | 'time' | 'dayTime' | 'date'

const BY_PRECISION: Record<TimePrecision, Intl.DateTimeFormat> = {
  timeSeconds: timeWithSeconds,
  time: timeOfDay,
  dayTime: dayAndTime,
  date: calendarDate,
}

export function formatTimestamp(timeMs: number, precision: TimePrecision): string {
  return BY_PRECISION[precision].format(timeMs)
}
