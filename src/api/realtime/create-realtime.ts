import { WS_PATH } from '@contract'
import { PriceStore } from './price-store'
import { RealtimeClient, type RealtimeClientOptions } from './realtime-client'

export interface Realtime {
  client: RealtimeClient
  prices: PriceStore
}

/** The socket URL on the page's own origin (the dev server proxies it to the API). */
export function defaultSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}${WS_PATH}`
}

/** Creates a client and a price store, with the client's ticks feeding the store. */
export function createRealtime(options: RealtimeClientOptions): Realtime {
  const client = new RealtimeClient(options)
  const prices = new PriceStore()
  client.onTicks((ticks) => prices.apply(ticks))
  return { client, prices }
}
