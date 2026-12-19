/**
 * Values that more than one part of the app must agree on.
 *
 * Only shared values belong here. A constant used by one file (a page size, a
 * drag threshold) stays in that file, next to the code it tunes.
 */

export const SECOND_MS = 1000
export const MINUTE_MS = 60 * SECOND_MS
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS
export const WEEK_MS = 7 * DAY_MS

/**
 * Where each persisted store is saved in localStorage. Changing one forgets
 * what users had saved. `theme` is also read by the inline script in
 * index.html, which cannot import this file: change both together.
 */
export const STORAGE_KEYS = {
  watchlist: 'sarwa:watchlist',
  theme: 'sarwa:theme',
  layout: 'sarwa:layout',
} as const
