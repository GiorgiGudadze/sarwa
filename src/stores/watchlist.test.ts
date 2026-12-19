import { describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '@/lib/constants'
import { useWatchlistStore } from './watchlist'

const STORAGE_KEY = STORAGE_KEYS.watchlist
const { toggle } = useWatchlistStore.getState()
const symbols = () => useWatchlistStore.getState().symbols

describe('watchlist store', () => {
  it('adds a symbol, then removes it on the second toggle', () => {
    toggle('AAPL')
    toggle('MSFT')
    expect(symbols()).toEqual(['AAPL', 'MSFT'])

    toggle('AAPL')
    expect(symbols()).toEqual(['MSFT'])
  })

  it('saves to localStorage', () => {
    toggle('NVDA')
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    expect(saved.state.symbols).toEqual(['NVDA'])
  })

  it('restores what was saved', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { symbols: ['TSLA'] }, version: 1 }))
    await useWatchlistStore.persist.rehydrate()
    expect(symbols()).toEqual(['TSLA'])
  })

  it('discards anything in storage that is not a list of symbols', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { symbols: ['TSLA', 42, null, 'TSLA'] }, version: 1 }),
    )
    await useWatchlistStore.persist.rehydrate()
    expect(symbols()).toEqual(['TSLA'])

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { symbols: 'oops' }, version: 1 }))
    await useWatchlistStore.persist.rehydrate()
    expect(symbols()).toEqual([])
  })
})
