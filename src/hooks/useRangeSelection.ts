import type { IChartApi, ISeriesApi } from 'lightweight-charts'
import { type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useRef } from 'react'
import { formatTimestamp, type TimePrecision } from '@/lib/format'

/** Below this many pixels a press is a click (the crosshair's job), not a drag. */
const DRAG_THRESHOLD_PX = 4

interface RangeSelectionOptions {
  chartRef: RefObject<{ chart: IChartApi; series: ISeriesApi<'Area'> } | null>
  /** Converts the chart's time (seconds, shifted to local time) back to epoch ms. */
  toEpochMs: RefObject<(chartTime: number) => number>
  /** How precisely to print the ends of the span while dragging. */
  precision: TimePrecision
  live: boolean
  onSelect: ((startMs: number, endMs: number, reachesNow: boolean) => void) | undefined
}

/**
 * Drag across the chart with a mouse or pen to pick a span of time. While
 * dragging, a band shades the span and names its ends; Escape cancels.
 * Touch is left alone: there a finger scrubs the crosshair and scrolls the page.
 *
 * Returns the pointer-down handler for the element around the chart, and refs
 * for the band and its label, which are drawn imperatively so a drag does not
 * re-render React on every move.
 */
export function useRangeSelection({
  chartRef,
  toEpochMs,
  precision,
  live,
  onSelect,
}: RangeSelectionOptions) {
  const bandRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const stopRef = useRef<(() => void) | null>(null)

  // A drag in progress when the chart goes away must not leave listeners behind.
  useEffect(() => () => stopRef.current?.(), [])

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    const current = chartRef.current
    const band = bandRef.current
    const label = labelRef.current
    if (!onSelect || !current || !band || !label) return
    if (event.button !== 0 || event.pointerType === 'touch') return
    const { chart, series } = current
    const bounds = event.currentTarget.getBoundingClientRect()
    const count = series.data().length
    if (count < 2) return

    /** The pixel (within the plot) and the index of the point nearest to it. */
    const pointAt = (clientX: number) => {
      const x = Math.min(Math.max(clientX - bounds.left, 0), chart.timeScale().width())
      const logical = chart.timeScale().coordinateToLogical(x) ?? 0
      return { x, index: Math.min(Math.max(Math.round(logical), 0), count - 1) }
    }
    const timeAt = (index: number) => {
      const point = series.dataByIndex(index)
      return point ? toEpochMs.current(Number(point.time)) : 0
    }

    const start = pointAt(event.clientX)
    let end = start
    let dragging = false

    const draw = () => {
      band.style.left = `${Math.min(start.x, end.x)}px`
      band.style.width = `${Math.abs(end.x - start.x)}px`
      band.style.bottom = `${chart.timeScale().height()}px`
      const first = timeAt(Math.min(start.index, end.index))
      const last = timeAt(Math.max(start.index, end.index))
      label.textContent = `${formatTimestamp(first, precision)} – ${formatTimestamp(last, precision)}`
      band.hidden = false
    }

    const handleMove = (move: PointerEvent) => {
      end = pointAt(move.clientX)
      if (!dragging && Math.abs(end.x - start.x) < DRAG_THRESHOLD_PX) return
      dragging = true
      draw()
    }
    const stop = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('keydown', handleKey)
      band.hidden = true
      stopRef.current = null
    }
    const handleUp = (up: PointerEvent) => {
      end = pointAt(up.clientX)
      stop()
      if (!dragging || end.index === start.index) return
      const first = Math.min(start.index, end.index)
      const last = Math.max(start.index, end.index)
      onSelect(timeAt(first), timeAt(last), live && last === count - 1)
    }
    const handleKey = (key: KeyboardEvent) => {
      if (key.key === 'Escape') stop()
    }

    stopRef.current?.()
    stopRef.current = stop
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('keydown', handleKey)
  }

  return { onPointerDown, bandRef, labelRef }
}
