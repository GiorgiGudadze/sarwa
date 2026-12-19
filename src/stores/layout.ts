import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { STORAGE_KEYS } from '@/lib/constants'
import { debouncedStorage } from '@/lib/debounced-storage'
import { clampSize, type SizeBounds } from '@/lib/resize'

export const LIST_WIDTH_DEFAULT = 400
/** Below 320 the list's toolbar wraps; above 560 the chart gets too little room on a laptop. */
export const LIST_WIDTH_BOUNDS: SizeBounds = { min: 320, max: 560 }

interface LayoutState {
  /** Width of the stock list on wide screens, in pixels. */
  listWidth: number
  setListWidth: (width: number) => void
  resetListWidth: () => void
}

/**
 * Dragging the list's edge sets its width on every pointer move. Saving waits
 * until the width has stayed put this long, so a drag is one write, not dozens.
 */
const SAVE_DELAY_MS = 250
const storage = debouncedStorage(() => localStorage, SAVE_DELAY_MS)

/** Writes a width that is still waiting to be saved. Runs as the page closes. */
export function saveLayoutNow(): void {
  storage.flush()
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', saveLayoutNow)

/** Keeps a stored width only if it is a size the list can have. */
function sanitizeWidth(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? clampSize(value, LIST_WIDTH_BOUNDS)
    : LIST_WIDTH_DEFAULT
}

/** Layout choices that are remembered in localStorage. */
export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      listWidth: LIST_WIDTH_DEFAULT,
      setListWidth: (width) => set({ listWidth: clampSize(width, LIST_WIDTH_BOUNDS) }),
      resetListWidth: () => set({ listWidth: LIST_WIDTH_DEFAULT }),
    }),
    {
      name: STORAGE_KEYS.layout,
      version: 1,
      storage: createJSONStorage(() => storage),
      partialize: (state) => ({ listWidth: state.listWidth }),
      merge: (persisted, current) => ({
        ...current,
        listWidth: sanitizeWidth((persisted as Partial<LayoutState> | undefined)?.listWidth),
      }),
    },
  ),
)
