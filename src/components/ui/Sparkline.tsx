import { memo } from 'react'
import type { Direction } from '@/lib/change'
import { cn } from '@/lib/cn'

const WIDTH = 100
const HEIGHT = 32
/** Keeps the stroke from being clipped at the top and bottom edges. */
const PADDING = 2

const COLOR: Record<Direction, string> = {
  up: 'text-up',
  down: 'text-down',
  flat: 'text-subtle',
}

/** A small, axis-less trend line. Decorative: the numbers beside it carry the meaning. */
export const Sparkline = memo(function Sparkline({
  points,
  direction,
  className,
}: {
  points: readonly number[]
  direction: Direction
  className?: string
}) {
  if (points.length < 2) return null

  let min = Infinity
  let max = -Infinity
  for (const point of points) {
    if (point < min) min = point
    if (point > max) max = point
  }
  const span = max - min || 1
  const path = points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * WIDTH
      const y = PADDING + (1 - (point - min) / span) * (HEIGHT - 2 * PADDING)
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join('')

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={cn(COLOR[direction], className)}
    >
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
})
