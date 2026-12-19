import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { debouncedStorage, type KeyValueStorage } from './debounced-storage'

function memoryStorage() {
  const values = new Map<string, string>()
  const storage: KeyValueStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => void values.set(key, value)),
    removeItem: (key) => void values.delete(key),
  }
  return storage
}

describe('debouncedStorage', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('turns a burst of writes into one write of the last value, once the burst stops', () => {
    const inner = memoryStorage()
    const storage = debouncedStorage(() => inner, 250)

    for (let width = 400; width <= 460; width += 1) storage.setItem('layout', String(width))
    vi.advanceTimersByTime(249)
    expect(inner.setItem).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(inner.setItem).toHaveBeenCalledTimes(1)
    expect(inner.getItem('layout')).toBe('460')
  })

  it('reads back a value that is still waiting to be written', () => {
    const inner = memoryStorage()
    inner.setItem('layout', 'old')
    const storage = debouncedStorage(() => inner, 250)

    storage.setItem('layout', 'new')
    expect(storage.getItem('layout')).toBe('new')
  })

  it('writes at once on flush, and not again when the timer would have fired', () => {
    const inner = memoryStorage()
    const storage = debouncedStorage(() => inner, 250)

    storage.setItem('layout', '480')
    storage.flush()
    expect(inner.getItem('layout')).toBe('480')

    vi.advanceTimersByTime(1000)
    expect(inner.setItem).toHaveBeenCalledTimes(1)
  })

  it('drops a waiting write when the key is removed', () => {
    const inner = memoryStorage()
    const storage = debouncedStorage(() => inner, 250)

    storage.setItem('layout', '480')
    storage.removeItem('layout')
    vi.advanceTimersByTime(1000)
    expect(inner.getItem('layout')).toBeNull()
  })

  it('keeps going when the browser refuses to store anything', () => {
    const storage = debouncedStorage(
      () => ({
        getItem: () => null,
        setItem: () => {
          throw new DOMException('Quota exceeded', 'QuotaExceededError')
        },
        removeItem: () => {},
      }),
      250,
    )

    storage.setItem('layout', '480')
    expect(() => vi.advanceTimersByTime(250)).not.toThrow()
  })
})
