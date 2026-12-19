/** The part of `Storage` a persisted store uses. zustand's `StateStorage` has the same shape. */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface DebouncedStorage extends KeyValueStorage {
  /** Writes whatever is waiting now. Call it before the page goes away. */
  flush(): void
}

/**
 * Wraps `storage` so a burst of writes becomes one: each `setItem` waits until
 * nothing has been written for `delayMs`, and only the last value per key is
 * saved. Reads see the waiting value, so the caller never reads back an old one.
 *
 * `getStorage` is called on each access rather than once, so a storage that
 * cannot be opened (some private browsing modes) fails only the call that used it.
 */
export function debouncedStorage(
  getStorage: () => KeyValueStorage,
  delayMs: number,
): DebouncedStorage {
  const pending = new Map<string, string>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush() {
    clearTimeout(timer)
    timer = undefined
    for (const [key, value] of pending) {
      try {
        getStorage().setItem(key, value)
      } catch {
        // Full or unavailable storage: the value still applies for this visit.
      }
    }
    pending.clear()
  }

  return {
    getItem: (key) => pending.get(key) ?? getStorage().getItem(key),
    setItem(key, value) {
      pending.set(key, value)
      clearTimeout(timer)
      timer = setTimeout(flush, delayMs)
    },
    removeItem(key) {
      pending.delete(key)
      getStorage().removeItem(key)
    },
    flush,
  }
}
