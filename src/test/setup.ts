import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { LIST_WIDTH_DEFAULT, saveLayoutNow, useLayoutStore } from '@/stores/layout'
import { useWatchlistStore } from '@/stores/watchlist'

// Browser APIs that jsdom lacks, used by the resize handle and by Radix Select.
// Layout does not exist here, so doing nothing is the faithful behaviour.
const missingInJsdom: Record<string, () => unknown> = {
  setPointerCapture() {},
  releasePointerCapture() {},
  hasPointerCapture: () => false,
  scrollIntoView() {},
}
for (const [name, stub] of Object.entries(missingInJsdom)) {
  if (!(name in Element.prototype)) Object.assign(Element.prototype, { [name]: stub })
}

// jsdom has no media queries either. Report the default: a wide screen, motion allowed.
// jsdom has the property, but not a working function.
if (typeof window.matchMedia !== 'function') {
  Object.assign(window, {
    matchMedia: (media: string) => ({
      media,
      matches: false,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }),
  })
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
  useWatchlistStore.setState({ symbols: [] })
  useLayoutStore.setState({ listWidth: LIST_WIDTH_DEFAULT })
  // The layout saves after a pause; save now so no write lands in the next test.
  saveLayoutNow()
  // Each of those wrote itself back to storage.
  localStorage.clear()
})
