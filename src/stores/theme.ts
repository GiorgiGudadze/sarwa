import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { STORAGE_KEYS } from '@/lib/constants'

export type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
}

/** What the inline script in index.html applied: the saved theme, or the system's. */
function appliedTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/**
 * The theme, saved in localStorage once the user picks one. Until then nothing
 * is saved, so the app keeps following the system setting.
 */
const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: appliedTheme(),
      setTheme: (theme) => {
        // CSS reads the attribute; the chart reads the store.
        document.documentElement.dataset.theme = theme
        set({ theme })
      },
    }),
    {
      name: STORAGE_KEYS.theme,
      version: 1,
      partialize: (state) => ({ theme: state.theme }),
      // The page already shows what the inline script applied; storage cannot disagree
      // with it except by being unreadable, so the attribute wins.
      merge: (_persisted, current) => ({ ...current, theme: appliedTheme() }),
    },
  ),
)

export function setTheme(theme: Theme): void {
  useThemeStore.getState().setTheme(theme)
}

/** The active theme. */
export function useTheme(): Theme {
  return useThemeStore((state) => state.theme)
}
