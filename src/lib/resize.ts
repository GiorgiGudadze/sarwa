/** The smallest and largest size, in pixels, a resizable panel may take. */
export interface SizeBounds {
  min: number
  max: number
}

/** `value` rounded to a whole pixel and kept within `bounds`. */
export function clampSize(value: number, { min, max }: SizeBounds): number {
  return Math.round(Math.min(max, Math.max(min, value)))
}

/**
 * The size a key press moves a resize handle to, or `null` when the key does
 * nothing. Arrows step by `step` (four times that with Shift), Home and End jump
 * to the bounds. Follows the WAI-ARIA window splitter pattern for a vertical
 * splitter, where right makes the panel on the left wider.
 */
export function sizeAfterKey(
  key: string,
  shiftKey: boolean,
  current: number,
  bounds: SizeBounds,
  step: number,
): number | null {
  const amount = shiftKey ? step * 4 : step
  switch (key) {
    case 'ArrowRight':
      return clampSize(current + amount, bounds)
    case 'ArrowLeft':
      return clampSize(current - amount, bounds)
    case 'Home':
      return bounds.min
    case 'End':
      return bounds.max
    default:
      return null
  }
}
