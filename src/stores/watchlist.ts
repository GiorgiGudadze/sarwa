import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { STORAGE_KEYS } from '@/lib/constants'

interface WatchlistState {
  /** Starred symbols, in the order they were added. */
  symbols: string[]
  toggle: (symbol: string) => void
}

/** Keeps only what a watchlist can contain, whatever was found in storage. */
function sanitize(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((item): item is string => typeof item === 'string'))]
}

/**
 * The watchlist lives in localStorage. The app reads and changes it through
 * the three hooks at the end of this file, not through the store (which is
 * exported for tests), so moving it to an API later means changing this file only.
 */
export const useWatchlistStore = create<WatchlistState>()(
  persist(
    (set) => ({
      symbols: [],
      toggle: (symbol) =>
        set((state) => ({
          symbols: state.symbols.includes(symbol)
            ? state.symbols.filter((item) => item !== symbol)
            : [...state.symbols, symbol],
        })),
    }),
    {
      name: STORAGE_KEYS.watchlist,
      version: 1,
      partialize: (state) => ({ symbols: state.symbols }),
      merge: (persisted, current) => ({
        ...current,
        symbols: sanitize((persisted as Partial<WatchlistState> | undefined)?.symbols),
      }),
    },
  ),
)

// Keep tabs in step: a star added in one tab shows up in the others.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEYS.watchlist) void useWatchlistStore.persist.rehydrate()
  })
}

/** Whether `symbol` is starred. Re-renders only when that answer changes. */
export function useIsWatched(symbol: string): boolean {
  return useWatchlistStore((state) => state.symbols.includes(symbol))
}

/** Starred symbols, oldest first. */
export function useWatchlistSymbols(): readonly string[] {
  return useWatchlistStore((state) => state.symbols)
}

export function useToggleWatched(): (symbol: string) => void {
  return useWatchlistStore((state) => state.toggle)
}
