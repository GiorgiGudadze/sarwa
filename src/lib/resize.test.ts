import { describe, expect, it } from 'vitest'
import { clampSize, sizeAfterKey } from './resize'

const bounds = { min: 320, max: 560 }

describe('clampSize', () => {
  it('keeps a size within the bounds and on a whole pixel', () => {
    expect(clampSize(100, bounds)).toBe(320)
    expect(clampSize(900, bounds)).toBe(560)
    expect(clampSize(400.6, bounds)).toBe(401)
  })
})

describe('sizeAfterKey', () => {
  it('steps with the arrows, further with Shift, and stops at the bounds', () => {
    expect(sizeAfterKey('ArrowRight', false, 400, bounds, 16)).toBe(416)
    expect(sizeAfterKey('ArrowLeft', false, 400, bounds, 16)).toBe(384)
    expect(sizeAfterKey('ArrowRight', true, 400, bounds, 16)).toBe(464)
    expect(sizeAfterKey('ArrowRight', true, 550, bounds, 16)).toBe(560)
    expect(sizeAfterKey('ArrowLeft', false, 325, bounds, 16)).toBe(320)
  })

  it('jumps to the bounds with Home and End', () => {
    expect(sizeAfterKey('Home', false, 400, bounds, 16)).toBe(320)
    expect(sizeAfterKey('End', false, 400, bounds, 16)).toBe(560)
  })

  it('ignores every other key, so they keep their usual meaning', () => {
    expect(sizeAfterKey('Tab', false, 400, bounds, 16)).toBeNull()
    expect(sizeAfterKey('ArrowUp', false, 400, bounds, 16)).toBeNull()
  })
})
