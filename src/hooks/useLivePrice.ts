import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { LivePrice } from '@/api/realtime/price-store'
import { useRealtime } from './useRealtime'

/**
 * Keeps the app subscribed to `symbol`'s live feed while mounted and `enabled`.
 *
 * For a component that reads `PriceStore` imperatively (the chart, which draws
 * ticks without a React render). Everything else wants `useLivePrice`.
 */
export function useLiveSubscription(symbol: string, enabled = true): void {
  const { client } = useRealtime()

  useEffect(() => {
    if (!enabled) return
    return client.subscribe([symbol])
  }, [client, symbol, enabled])
}

/**
 * The live price of `symbol`, or undefined until its first tick arrives.
 *
 * Mounting this is what subscribes the app to the symbol and unmounting
 * releases it, so the socket only ever carries what is on screen. Pass
 * `enabled: false` to hold the last price without receiving new ones.
 */
export function useLivePrice(
  symbol: string,
  { enabled = true }: { enabled?: boolean } = {},
): LivePrice | undefined {
  const { prices } = useRealtime()
  useLiveSubscription(symbol, enabled)

  // Stable between renders: a new function would make React drop and re-add
  // the store listener on every render of every price.
  const subscribe = useCallback(
    (onChange: () => void) => prices.subscribe(symbol, onChange),
    [prices, symbol],
  )
  const getSnapshot = useCallback(() => prices.get(symbol), [prices, symbol])
  return useSyncExternalStore(subscribe, getSnapshot)
}
