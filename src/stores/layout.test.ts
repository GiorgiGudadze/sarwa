import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '@/lib/constants'
import { saveLayoutNow, useLayoutStore } from './layout'

/** The calls among `setItem`'s that saved the layout. */
const layoutWrites = (calls: [key: string, value: string][]) =>
  calls.filter(([key]) => key === STORAGE_KEYS.layout)

describe('layout store', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('saves a dragged width once, when the drag pauses, not on every pointer move', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const { setListWidth } = useLayoutStore.getState()

    for (let width = 400; width <= 460; width += 1) setListWidth(width)
    expect(layoutWrites(setItem.mock.calls)).toHaveLength(0)

    vi.advanceTimersByTime(250)
    expect(layoutWrites(setItem.mock.calls)).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.layout) ?? '{}')).toMatchObject({
      state: { listWidth: 460 },
    })
    setItem.mockRestore()
  })

  it('saves a waiting width straight away when asked, as it is when the page closes', () => {
    useLayoutStore.getState().setListWidth(480)
    saveLayoutNow()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.layout) ?? '{}')).toMatchObject({
      state: { listWidth: 480 },
    })
  })
})
