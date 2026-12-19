import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { cn } from '@/lib/cn'
import { sizeAfterKey, type SizeBounds } from '@/lib/resize'

interface ResizeHandleProps {
  /** Accessible name, e.g. "Resize stock list". */
  label: string
  /** The id of the panel this handle resizes. */
  controls: string
  /** The panel's current width in pixels. */
  value: number
  bounds: SizeBounds
  /** Called with the requested width; the owner clamps and stores it. */
  onResize: (width: number) => void
  /** Called on double-click, to go back to the default width. */
  onReset: () => void
  /** Pixels per arrow key press. */
  step?: number
  className?: string
}

/**
 * A vertical splitter on the right edge of a panel. Drag it with a mouse, pen
 * or finger; or focus it and use the arrow keys, Home and End. Double-click resets.
 *
 * There is no native element for a splitter, so this is a focusable
 * `role="separator"` with a value, as the WAI-ARIA window splitter pattern describes.
 */
export function ResizeHandle({
  label,
  controls,
  value,
  bounds,
  onResize,
  onReset,
  step = 16,
  className,
}: ResizeHandleProps) {
  const drag = useRef<{ startX: number; startValue: number } | null>(null)
  const [dragging, setDragging] = useState(false)

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    // Stops the drag from selecting text on either side.
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startValue: value }
    setDragging(true)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    onResize(drag.current.startValue + event.clientX - drag.current.startX)
  }

  function endDrag() {
    drag.current = null
    setDragging(false)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = sizeAfterKey(event.key, event.shiftKey, value, bounds, step)
    if (next === null) return
    event.preventDefault()
    onResize(next)
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-controls={controls}
      aria-orientation="vertical"
      aria-valuenow={value}
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      data-dragging={dragging || undefined}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={handleKeyDown}
      onDoubleClick={onReset}
      className={cn(
        // A wide hit area centred on the panel's border, taking no room in the layout.
        'group relative z-10 -mx-1.5 w-3 shrink-0 cursor-col-resize touch-none focus-visible:outline-none',
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 transition-colors group-hover:bg-accent/60 group-focus-visible:bg-accent group-data-dragging:bg-accent"
      />
    </div>
  )
}
