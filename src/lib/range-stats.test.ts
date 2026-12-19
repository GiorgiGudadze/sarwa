import { describe, expect, it } from 'vitest'
import { getRangeStats } from './range-stats'

const points = [
  { t: 1, price: 100 },
  { t: 2, price: 90 },
  { t: 3, price: 110 },
]

describe('getRangeStats', () => {
  it('reads open, high and low from the points', () => {
    expect(getRangeStats(points)).toEqual({ open: 100, high: 110, low: 90 })
  })

  it('lets the live price set a new high or low', () => {
    expect(getRangeStats(points, 120)).toEqual({ open: 100, high: 120, low: 90 })
    expect(getRangeStats(points, 80)).toEqual({ open: 100, high: 110, low: 80 })
    expect(getRangeStats(points, 100)).toEqual({ open: 100, high: 110, low: 90 })
  })

  it('has nothing to say about an empty series', () => {
    expect(getRangeStats([])).toBeUndefined()
  })
})
