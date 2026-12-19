import { useLivePrice } from './useLivePrice'

export interface StockPrice {
  price: number
  /** Set when the price just moved over the live feed; drives the flash. */
  flash: 'up' | 'down' | undefined
  /** Changes with every live update, so it can key an animation. */
  ts: number
}

/** The fields of a REST snapshot this hook falls back on. */
interface PriceSnapshot {
  symbol: string
  price: number
  ts: number
}

/**
 * The freshest known price for a stock: the live tick when there is one newer
 * than the REST snapshot, otherwise the snapshot.
 *
 * Calling this subscribes to the symbol's live feed for as long as the
 * component is mounted and `live` is true.
 */
export function useStockPrice(snapshot: PriceSnapshot, { live = true } = {}): StockPrice {
  const tick = useLivePrice(snapshot.symbol, { enabled: live })
  if (tick && tick.ts >= snapshot.ts) {
    return {
      price: tick.price,
      flash: tick.direction === 'none' ? undefined : tick.direction,
      ts: tick.ts,
    }
  }
  return { price: snapshot.price, flash: undefined, ts: snapshot.ts }
}
