export type Direction = 'up' | 'down' | 'flat'

export interface Change {
  absolute: number
  /** Fraction of the reference price: 0.01 is +1%. */
  ratio: number
  direction: Direction
}

/** How far `price` has moved from `reference`. */
export function getChange(price: number, reference: number): Change {
  // Work in cents so 0.1 + 0.2 style float noise cannot produce a false "up".
  const absolute = Math.round((price - reference) * 100) / 100
  return {
    absolute,
    ratio: reference === 0 ? 0 : absolute / reference,
    direction: absolute > 0 ? 'up' : absolute < 0 ? 'down' : 'flat',
  }
}
