import { useRef, useState } from 'react'
import { CalendarIcon, ChevronDownIcon } from '@/components/ui/icons'
import { Popover } from '@/components/ui/Popover'
import { cn } from '@/lib/cn'
import {
  type ChartSelection,
  describeWindow,
  PRESET_WINDOWS,
  type TimeWindow,
} from '@/lib/time-window'
import { QuickRangeList } from './QuickRangeList'
import { TimeRangeForm } from './TimeRangeForm'

interface TimeRangePickerProps {
  selection: ChartSelection
  onChange: (selection: ChartSelection) => void
  /** The window the server last served, to name windows with ends relative to now. */
  served: { from: number; to: number } | undefined
  /** The current time, to tell whether the window is one of today's quick ranges. */
  nowMs: number
}

/**
 * A button that names the custom range on the chart (or offers one), and a
 * panel to choose it: quick ranges on one side, exact From and To on the other.
 */
export function TimeRangePicker({ selection, onChange, served, nowMs }: TimeRangePickerProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const custom = selection.kind === 'custom' ? selection.window : undefined
  const label = custom ? describeWindow(custom, nowMs, served).label : undefined
  const initial = selection.kind === 'custom' ? selection.window : PRESET_WINDOWS[selection.range]

  function handleOpenChange(next: boolean) {
    setOpen(next)
    // On a phone the button sits mid-page and the panel is taller than the room
    // below it. Scrolling the button to the top first lets the panel fit.
    if (next && window.matchMedia('(max-width: 639px)').matches) {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      triggerRef.current?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
    }
  }

  function apply(next: TimeWindow, close: boolean) {
    onChange({ kind: 'custom', window: next })
    if (close) setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      label="Time range"
      className="w-[40rem]"
      trigger={
        <button
          ref={triggerRef}
          type="button"
          aria-label={label ? `Time range: ${label}` : 'Custom time range'}
          className={cn(
            'group inline-flex h-10 max-w-full scroll-mt-3 items-center gap-2 rounded-lg border px-3 text-sm font-medium whitespace-nowrap',
            custom
              ? 'border-line bg-surface text-fg shadow-sm'
              : 'border-transparent bg-raised text-muted hover:text-fg',
          )}
        >
          <CalendarIcon width={16} height={16} className="shrink-0" />
          <span className="truncate">{label ?? 'Custom'}</span>
          <ChevronDownIcon
            width={16}
            height={16}
            className="shrink-0 text-subtle transition-transform group-data-[state=open]:rotate-180"
          />
        </button>
      }
    >
      <div className="grid sm:grid-cols-[13rem_minmax(0,1fr)]">
        <QuickRangeList
          activeLabel={label}
          onPick={(range) => apply(range.window(Date.now()), true)}
        />
        <TimeRangeForm initial={initial} onApply={apply} />
      </div>
    </Popover>
  )
}
