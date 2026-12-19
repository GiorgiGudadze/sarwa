import { type FormEvent, type ReactNode, useRef, useState } from 'react'
import { ChevronsLeftIcon, ChevronsRightIcon, ZoomOutIcon } from '@/components/ui/icons'
import { parseTimePoint, timePointToText } from '@/lib/time-point'
import { checkWindow, shiftWindow, type TimeWindow, zoomOutWindow } from '@/lib/time-window'
import { TimeField } from './TimeField'

const FORMAT_ERROR = 'Use now, 15m ago, or a date like 2026-12-19 09:30.'

interface TimeRangeFormProps {
  /** The window the fields start from. */
  initial: TimeWindow
  /**
   * Called with a window to show. `close` is true for Apply, false for the
   * move and zoom buttons, which update the chart and leave the form open.
   */
  onApply: (window: TimeWindow, close: boolean) => void
}

type FieldErrors = { from?: string; to?: string }

/** Two time fields, buttons to move or widen the window, and Apply. */
export function TimeRangeForm({ initial, onApply }: TimeRangeFormProps) {
  const [fromText, setFromText] = useState(() => timePointToText(initial.from))
  const [toText, setToText] = useState(() => timePointToText(initial.to))
  const [errors, setErrors] = useState<FieldErrors>({})
  // What relative times resolve against in the hints. Refreshed on every action.
  const [nowMs, setNowMs] = useState(() => Date.now())
  const fromRef = useRef<HTMLInputElement>(null)
  const toRef = useRef<HTMLInputElement>(null)

  const from = parseTimePoint(fromText)
  const to = parseTimePoint(toText)
  const draft = from && to ? checkWindow({ from, to }, nowMs) : undefined
  const canMove = draft?.ok === true

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const now = Date.now()
    setNowMs(now)
    const found: FieldErrors = {}
    if (!from) found.from = FORMAT_ERROR
    if (!to) found.to = FORMAT_ERROR
    if (from && to) {
      const check = checkWindow({ from, to }, now)
      if (!check.ok) found[check.field] = check.message
    }
    setErrors(found)
    if (found.from) fromRef.current?.focus()
    else if (found.to) toRef.current?.focus()
    else if (from && to) onApply({ from, to }, true)
  }

  function move(make: (fromMs: number, toMs: number, nowMs: number) => TimeWindow) {
    if (!from || !to) return
    const now = Date.now()
    const check = checkWindow({ from, to }, now)
    if (!check.ok) return
    const next = make(check.from, check.to, now)
    setFromText(timePointToText(next.from))
    setToText(timePointToText(next.to))
    setErrors({})
    setNowMs(now)
    onApply(next, false)
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Time range</h2>
        <div className="flex gap-1">
          <MoveButton
            label="Move earlier"
            disabled={!canMove}
            onClick={() => move((f, t, now) => shiftWindow(f, t, -1, now))}
          >
            <ChevronsLeftIcon width={18} height={18} />
          </MoveButton>
          <MoveButton
            label="Move later"
            disabled={!canMove || to?.kind === 'now'}
            onClick={() => move((f, t, now) => shiftWindow(f, t, 1, now))}
          >
            <ChevronsRightIcon width={18} height={18} />
          </MoveButton>
          <MoveButton label="Zoom out" disabled={!canMove} onClick={() => move(zoomOutWindow)}>
            <ZoomOutIcon width={18} height={18} />
          </MoveButton>
        </div>
      </div>
      <TimeField
        label="From"
        value={fromText}
        onChange={(text) => {
          setFromText(text)
          setErrors((current) => ({ ...current, from: undefined }))
        }}
        error={errors.from}
        nowMs={nowMs}
        inputRef={fromRef}
      />
      <TimeField
        label="To"
        value={toText}
        onChange={(text) => {
          setToText(text)
          setErrors((current) => ({ ...current, to: undefined }))
        }}
        error={errors.to}
        nowMs={nowMs}
        inputRef={toRef}
      />
      <button
        type="submit"
        className="mt-1 rounded-lg bg-fg py-2 text-sm font-medium text-surface hover:opacity-90"
      >
        Apply time range
      </button>
    </form>
  )
}

function MoveButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg border border-line p-1.5 text-muted hover:bg-raised hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}
