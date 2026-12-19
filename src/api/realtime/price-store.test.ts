import { describe, expect, it, vi } from 'vitest'
import { PriceStore } from './price-store'

describe('PriceStore', () => {
  it('records the direction of each change', () => {
    const store = new PriceStore()
    store.apply([{ symbol: 'AAPL', price: 100, ts: 1 }])
    expect(store.get('AAPL')).toEqual({ price: 100, ts: 1, direction: 'none' })

    store.apply([{ symbol: 'AAPL', price: 101, ts: 2 }])
    expect(store.get('AAPL')?.direction).toBe('up')

    store.apply([{ symbol: 'AAPL', price: 99.5, ts: 3 }])
    expect(store.get('AAPL')?.direction).toBe('down')
  })

  it('notifies only the listeners of symbols that changed', () => {
    const store = new PriceStore()
    const onApple = vi.fn()
    const onTesla = vi.fn()
    store.subscribe('AAPL', onApple)
    store.subscribe('TSLA', onTesla)

    store.apply([{ symbol: 'AAPL', price: 100, ts: 1 }])

    expect(onApple).toHaveBeenCalledTimes(1)
    expect(onTesla).not.toHaveBeenCalled()
  })

  it('notifies once per symbol per batch, with the last price winning', () => {
    const store = new PriceStore()
    const listener = vi.fn()
    store.subscribe('AAPL', listener)

    store.apply([
      { symbol: 'AAPL', price: 100, ts: 1 },
      { symbol: 'AAPL', price: 102, ts: 2 },
    ])

    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.get('AAPL')?.price).toBe(102)
  })

  it('keeps the same snapshot and stays quiet when the price did not change', () => {
    const store = new PriceStore()
    store.apply([{ symbol: 'AAPL', price: 100, ts: 1 }])
    const before = store.get('AAPL')
    const listener = vi.fn()
    store.subscribe('AAPL', listener)

    store.apply([{ symbol: 'AAPL', price: 100, ts: 2 }])

    expect(store.get('AAPL')).toBe(before)
    expect(listener).not.toHaveBeenCalled()
  })

  it('drops ticks that arrive out of order', () => {
    const store = new PriceStore()
    store.apply([{ symbol: 'AAPL', price: 100, ts: 10 }])
    store.apply([{ symbol: 'AAPL', price: 90, ts: 5 }])
    expect(store.get('AAPL')?.price).toBe(100)
  })

  it('stops notifying after unsubscribe', () => {
    const store = new PriceStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribe('AAPL', listener)
    unsubscribe()
    store.apply([{ symbol: 'AAPL', price: 100, ts: 1 }])
    expect(listener).not.toHaveBeenCalled()
  })
})
