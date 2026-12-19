import { describe, expect, it } from 'vitest'
import { getChange } from './change'
import {
  formatCompactCurrency,
  formatPrice,
  formatSignedPercent,
  formatSignedPrice,
} from './format'

describe('formatters', () => {
  it('formats prices as US dollars with cents', () => {
    expect(formatPrice(1234.5)).toBe('$1,234.50')
    expect(formatPrice(0.5)).toBe('$0.50')
  })

  it('signs changes, except zero', () => {
    expect(formatSignedPrice(1.5)).toBe('+$1.50')
    expect(formatSignedPrice(-1.5)).toBe('-$1.50')
    expect(formatSignedPrice(0)).toBe('$0.00')
    expect(formatSignedPercent(0.01234)).toBe('+1.23%')
    expect(formatSignedPercent(-0.5)).toBe('-50.00%')
    expect(formatSignedPercent(0)).toBe('0.00%')
  })

  it('abbreviates large amounts', () => {
    expect(formatCompactCurrency(3.85e12)).toBe('$3.85T')
    expect(formatCompactCurrency(412.3e9)).toBe('$412.3B')
  })
})

describe('getChange', () => {
  it('measures the move from a reference price', () => {
    expect(getChange(110, 100)).toEqual({ absolute: 10, ratio: 0.1, direction: 'up' })
    expect(getChange(95, 100)).toEqual({ absolute: -5, ratio: -0.05, direction: 'down' })
    expect(getChange(100, 100).direction).toBe('flat')
  })

  it('is not fooled by floating point noise', () => {
    expect(getChange(0.1 + 0.2, 0.3).direction).toBe('flat')
  })
})
