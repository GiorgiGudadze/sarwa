import { useId } from 'react'
import { cn } from '@/lib/cn'

interface Option<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  /** Names the group for assistive technology; not shown. */
  label: string
  options: readonly Option<T>[]
  /** The chosen option, or null when none is (the choice was made elsewhere). */
  value: T | null
  onChange: (value: T) => void
  /** `fill` stretches the segments to share the full width. */
  layout?: 'fit' | 'fill'
  className?: string
}

/**
 * A single-choice control drawn as a row of segments. It is a native radio
 * group underneath, which is where the keyboard behaviour comes from.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  layout = 'fit',
  className,
}: SegmentedControlProps<T>) {
  const name = useId()
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="sr-only">{label}</legend>
      <div className={cn('rounded-lg bg-raised p-1', layout === 'fill' ? 'flex' : 'inline-flex')}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'rounded-md px-3 py-1.5 text-center text-sm font-medium whitespace-nowrap transition-colors',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
              layout === 'fill' && 'flex-1',
              option.value === value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
