import type { History, HistoryPoint } from '@contract'
import {
  AreaSeries,
  ColorType,
  createChart,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  LastPriceAnimationMode,
  LineStyle,
  type MouseEventParams,
  TickMarkType,
  TrackingModeExitMode,
  type UTCTimestamp,
} from 'lightweight-charts'
import { useEffect, useMemo, useRef } from 'react'
import { useLiveSubscription } from '@/hooks/useLivePrice'
import { useRangeSelection } from '@/hooks/useRangeSelection'
import { useRealtime } from '@/hooks/useRealtime'
import { DAY_MS, MINUTE_MS, SECOND_MS } from '@/lib/constants'
import { formatTimestamp } from '@/lib/format'
import { precisionForSpan } from '@/lib/time-window'
import { type Theme, useTheme } from '@/stores/theme'

interface PriceChartProps {
  history: History
  /** Extend the series with live ticks. Off for a window that ends in the past. */
  live: boolean
  /** Called with the point under the crosshair, or null when it leaves. Must be stable. */
  onHover: (point: HistoryPoint | null) => void
  /**
   * Called when a span is dragged across the chart: its first and last points,
   * and whether it reached the newest point of a live chart.
   */
  onSelectRange?: (startMs: number, endMs: number, reachesNow: boolean) => void
  /** Called on double-click. */
  onZoomOut?: () => void
}

interface Palette {
  background: string
  text: string
  grid: string
  crosshair: string
  up: string
  down: string
}

/**
 * The chart draws on a canvas, so it needs the theme's colours as values, not
 * classes. They are read from the element carrying `theme`, which is what
 * makes the result follow a theme switch.
 */
function readPalette(theme: Theme): Palette {
  const root = document.querySelector(`[data-theme='${theme}']`) ?? document.documentElement
  const style = getComputedStyle(root)
  const read = (name: string) => style.getPropertyValue(name).trim()
  return {
    background: read('--canvas'),
    text: read('--muted'),
    grid: read('--line'),
    crosshair: read('--subtle'),
    up: read('--up'),
    down: read('--down'),
  }
}

/** `#rrggbb` → `rgba(r, g, b, alpha)` */
function withAlpha(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1, 7), 16)
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

function areaColors(color: string) {
  return {
    lineColor: color,
    topColor: withAlpha(color, 0.28),
    bottomColor: withAlpha(color, 0),
    crosshairMarkerBackgroundColor: color,
  }
}

/** Series with more than one point per day need the time of day on the axis. */
const INTRADAY_STEP_MS = DAY_MS
/** Series with more than one point per minute need seconds. */
const SUB_MINUTE_STEP_MS = MINUTE_MS

/**
 * The price chart for one stock and range.
 *
 * The chart instance is created once and driven imperatively: history replaces
 * its data, and each live tick overwrites (or appends) the newest point
 * straight from the price store, without a React render. That makes it the one
 * component that reads `PriceStore` directly instead of through `useLivePrice`.
 *
 * Loaded lazily (default export) because the charting library is the largest
 * dependency in the app.
 */
export default function PriceChart({
  history,
  live,
  onHover,
  onSelectRange,
  onZoomOut,
}: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<{ chart: IChartApi; series: ISeriesApi<'Area'> } | null>(null)
  // Set with each series, which fixes the local-time shift its times carry.
  const toEpochMsRef = useRef((chartTime: number) => chartTime * SECOND_MS)
  const selection = useRangeSelection({
    chartRef,
    toEpochMs: toEpochMsRef,
    precision: precisionForSpan(history.to - history.from),
    live,
    onSelect: onSelectRange,
  })
  const { prices } = useRealtime()
  // The chart's own claim on the symbol's feed: it must not depend on another
  // component (the headline) happening to show the same stock.
  useLiveSubscription(history.symbol, live)
  const theme = useTheme()
  const palette = useMemo(() => readPalette(theme), [theme])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const chart = createChart(container, {
      autoSize: true,
      layout: { fontFamily: getComputedStyle(document.body).fontFamily, fontSize: 12 },
      grid: { vertLines: { visible: false } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
      timeScale: {
        borderVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
        // Keep the whole range in view when the chart narrows (the stock list can be
        // dragged wider). By default the chart keeps its bar spacing and cuts off the latest prices.
        lockVisibleTimeRangeOnResize: true,
      },
      crosshair: {
        mode: CrosshairMode.Magnet,
        horzLine: { visible: false, labelVisible: false },
        vertLine: { width: 1, style: LineStyle.Dashed },
      },
      // A fixed window onto the selected range: no panning or zooming.
      handleScroll: false,
      handleScale: false,
      // On touch, the crosshair goes away when the finger lifts, so the
      // headline returns to the live price instead of staying on a past point.
      trackingMode: { exitMode: TrackingModeExitMode.OnTouchEnd },
    })
    const series = chart.addSeries(AreaSeries, {
      lineWidth: 2,
      priceLineVisible: false,
      lastPriceAnimation: reduceMotion
        ? LastPriceAnimationMode.Disabled
        : LastPriceAnimationMode.OnDataUpdate,
    })
    chartRef.current = { chart, series }

    return () => {
      chartRef.current = null
      chart.remove()
    }
  }, [])

  // Reports the point under the crosshair. Kept apart from the data below: a
  // live chart is given fresh data every step, and the library reports the
  // crosshair again after each change, so a hover carries on across it.
  useEffect(() => {
    const current = chartRef.current
    if (!current) return
    const { chart, series } = current
    const handleCrosshairMove = (param: MouseEventParams) => {
      const data = param.seriesData.get(series)
      if (typeof param.time !== 'number' || !data || !('value' in data)) {
        onHover(null)
        return
      }
      onHover({ t: toEpochMsRef.current(param.time), price: data.value })
    }
    chart.subscribeCrosshairMove(handleCrosshairMove)
    return () => {
      onHover(null)
      // The chart may already be gone if this runs during unmount.
      if (chartRef.current) chart.unsubscribeCrosshairMove(handleCrosshairMove)
    }
  }, [onHover])

  useEffect(() => {
    const current = chartRef.current
    const first = history.points[0]
    const last = history.points.at(-1)
    if (!current || !first || !last) return
    const { chart, series } = current

    // The library plots UTC. Shifting every point by the local offset makes
    // the axis read in local time. One offset is used for the whole series so
    // times stay strictly increasing across a daylight-saving change.
    const offsetMs = -new Date(last.t).getTimezoneOffset() * MINUTE_MS
    const toChartTime = (timeMs: number) =>
      Math.floor((timeMs + offsetMs) / SECOND_MS) as UTCTimestamp
    const fromChartTime = (time: number) => time * SECOND_MS - offsetMs
    toEpochMsRef.current = fromChartTime
    const precision = precisionForSpan(history.to - history.from)
    const withSeconds = history.stepMs < SUB_MINUTE_STEP_MS

    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: palette.background },
        textColor: palette.text,
      },
      grid: { horzLines: { color: palette.grid } },
      crosshair: {
        vertLine: { color: palette.crosshair, labelBackgroundColor: palette.crosshair },
      },
      // Times are printed by the app's own formatter, so the axis, the
      // crosshair label and the headline all read the same way.
      localization: {
        timeFormatter: (time: number) => formatTimestamp(fromChartTime(time), precision),
      },
      timeScale: {
        timeVisible: history.stepMs < INTRADAY_STEP_MS,
        secondsVisible: withSeconds,
        // The library marks which ticks need seconds (12:05:30), so whole minutes stay short.
        tickMarkFormatter: (time: number, type: TickMarkType) =>
          type === TickMarkType.TimeWithSeconds
            ? formatTimestamp(fromChartTime(time), 'timeSeconds')
            : type === TickMarkType.Time
              ? formatTimestamp(fromChartTime(time), 'time')
              : null,
      },
    })
    series.setData(
      history.points.map((point) => ({ time: toChartTime(point.t), value: point.price })),
    )
    chart.timeScale().fitContent()

    // Where the range started: above it the period is up, below it down.
    const openLine = series.createPriceLine({
      price: first.price,
      color: palette.crosshair,
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: false,
    })

    let newestBucket = last.t
    let direction: 'up' | 'down' | undefined

    const syncWithLivePrice = () => {
      let price = last.price
      const tick = live ? prices.get(history.symbol) : undefined
      if (tick) {
        // The live price is the still-forming last point of the series.
        const bucket = Math.floor(tick.ts / history.stepMs) * history.stepMs
        if (bucket >= newestBucket) {
          series.update({ time: toChartTime(bucket), value: tick.price })
          if (bucket > newestBucket) chart.timeScale().fitContent()
          newestBucket = bucket
          price = tick.price
        }
      }
      const next = price >= first.price ? 'up' : 'down'
      if (next !== direction) {
        direction = next
        series.applyOptions(areaColors(palette[next]))
      }
    }
    syncWithLivePrice()
    // A window in the past is a snapshot: it neither listens for nor shows new prices.
    const unsubscribe = live ? prices.subscribe(history.symbol, syncWithLivePrice) : () => {}

    return () => {
      unsubscribe()
      // The chart may already be gone if this runs during unmount.
      if (chartRef.current) series.removePriceLine(openLine)
    }
  }, [history, live, prices, palette])

  return (
    // The wrapper takes the drag; the chart draws into the inner element, which it owns.
    <div
      className="relative size-full select-none pointer-fine:cursor-crosshair"
      onPointerDown={selection.onPointerDown}
      onDoubleClick={onZoomOut}
    >
      <div ref={containerRef} className="size-full" />
      <div
        ref={selection.bandRef}
        hidden
        className="pointer-events-none absolute top-0 z-10 border-x border-accent bg-accent/15"
      >
        <span
          ref={selection.labelRef}
          className="absolute top-2 left-1/2 -translate-x-1/2 rounded-md border border-line bg-surface px-2 py-0.5 text-xs whitespace-nowrap text-fg tabular-nums shadow-sm"
        />
      </div>
    </div>
  )
}
