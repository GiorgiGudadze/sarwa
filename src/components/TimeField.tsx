import { type Ref, useId, useRef } from 'react'
import { CalendarIcon } from '@/components/ui/icons'
import { cn } from '@/lib/cn'
import { formatInputDateTime, parseTimePoint, resolveTimePoint } from '@/lib/time-point'

interface TimeFieldProps {
  label: string
  value: string
  onChange: (text: string) => void
  /** Shown in place of the resolved time, and marks the field invalid. */
  error?: string
  /** The time relative values are resolved against for the hint. */
  nowMs: number
  inputRef?: Ref<HTMLInputElement>
}

/**
 * One end of a time range, typed as text (`now`, `15m ago`, `2026-12-19 09:30`).
 * Under it, the exact time it stands for, or what is wrong with it. The calendar
 * button opens the browser's own date and time picker.
 */
export function TimeField({ label, value, onChange, error, nowMs, inputRef }: TimeFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const pickerRef = useRef<HTMLInputElement>(null)
  const point = parseTimePoint(value)
  const resolved = point ? formatInputDateTime(resolveTimePoint(point, nowMs)) : undefined

  function openPicker() {
    const picker = pickerRef.current
    if (!picker) return
    try {
      picker.showPicker()
    } catch {
      // Older browsers have no showPicker; the field still takes typed dates.
      picker.focus()
    }
  }

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          ref={inputRef}
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={hintId}
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-lg border border-line bg-canvas py-2 pr-11 pl-3 text-sm aria-invalid:border-down"
        />
        <button
          type="button"
          onClick={openPicker}
          aria-label={`Choose ${label} date and time`}
          className="absolute top-1/2 right-1 -translate-y-1/2 rounded-md p-1.5 text-subtle hover:bg-raised hover:text-fg"
        >
          <CalendarIcon width={18} height={18} />
        </button>
        {/* Only here to host the native picker, anchored under the calendar button. */}
        <input
          ref={pickerRef}
          type="datetime-local"
          tabIndex={-1}
          aria-hidden
          value={resolved?.replace(' ', 'T') ?? ''}
          onChange={(event) => {
            if (event.target.value) onChange(event.target.value.replace('T', ' '))
          }}
          className="pointer-events-none absolute right-0 bottom-0 size-px opacity-0"
        />
      </div>
      <p
        id={hintId}
        className={cn('mt-1.5 text-xs tabular-nums', error ? 'text-down' : 'text-subtle')}
      >
        {error ?? resolved ?? 'Try now, 15m ago or 2026-12-19 09:30'}
      </p>
    </div>
  )
}
