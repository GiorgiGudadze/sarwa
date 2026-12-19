import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRealtime } from '@/api/realtime/create-realtime'
import { createSocketFactory } from '@/test/fake-socket'
import { useLivePrice, useLiveSubscription } from './useLivePrice'
import { RealtimeContext } from './useRealtime'

function setup() {
  const realtime = createRealtime({
    url: 'ws://test/ws',
    createSocket: createSocketFactory().createSocket,
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RealtimeContext value={realtime}>{children}</RealtimeContext>
  )
  return { realtime, wrapper }
}

describe('useLivePrice', () => {
  it('returns the latest tick for its symbol', () => {
    const { realtime, wrapper } = setup()
    const { result } = renderHook(() => useLivePrice('AAPL'), { wrapper })
    expect(result.current).toBeUndefined()

    act(() => realtime.prices.apply([{ symbol: 'AAPL', price: 210, ts: 1 }]))
    expect(result.current).toMatchObject({ price: 210 })
  })

  it('keeps one store listener across renders instead of re-subscribing each time', () => {
    const { realtime, wrapper } = setup()
    const subscribe = vi.spyOn(realtime.prices, 'subscribe')
    const { rerender } = renderHook(() => useLivePrice('AAPL'), { wrapper })
    const afterMount = subscribe.mock.calls.length

    rerender()
    rerender()
    act(() => realtime.prices.apply([{ symbol: 'AAPL', price: 210, ts: 1 }]))

    expect(subscribe.mock.calls.length).toBe(afterMount)
  })
})

describe('useLiveSubscription', () => {
  it('holds the symbol on the socket while mounted and enabled, and releases it after', () => {
    const { realtime, wrapper } = setup()
    const { rerender, unmount } = renderHook(
      ({ enabled }: { enabled: boolean }) => useLiveSubscription('AAPL', enabled),
      { wrapper, initialProps: { enabled: true } },
    )
    expect(realtime.client.activeSymbols).toEqual(['AAPL'])

    rerender({ enabled: false })
    expect(realtime.client.activeSymbols).toEqual([])

    rerender({ enabled: true })
    unmount()
    expect(realtime.client.activeSymbols).toEqual([])
  })
})
