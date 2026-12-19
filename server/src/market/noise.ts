/**
 * Deterministic value noise.
 *
 * Everything the simulator produces is a pure function of (seed, time), which
 * is what lets history and the live feed agree with each other without any
 * stored state.
 */

/** Hashes a (seed, lattice index) pair to a float in [-1, 1). */
function hash(seed: number, index: number): number {
  let h = (seed ^ Math.imul(index | 0, 0x9e3779b1)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 0x80000000 - 1
}

/** Linearly interpolated noise: random knots at integer `x`, continuous in between. */
export function valueNoise(seed: number, x: number): number {
  const index = Math.floor(x)
  const fraction = x - index
  const a = hash(seed, index)
  const b = hash(seed, index + 1)
  return a + (b - a) * fraction
}

/** FNV-1a: a stable 32-bit seed from a string. */
export function seedFromString(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  }
  return h >>> 0
}
