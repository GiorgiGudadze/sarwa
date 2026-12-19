import * as Primitive from '@radix-ui/react-select'
import { cn } from '@/lib/cn'
import { CheckIcon, ChevronDownIcon } from './icons'

interface Option<T extends string> {
  value: T
  label: string
}

interface SelectProps<T extends string> {
  /** Names the control for assistive technology. Not shown: the trigger shows the chosen option. */
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/**
 * A single-choice dropdown that matches the app's theme, unlike a native `<select>`,
 * whose menu is drawn by the operating system.
 *
 * Built on Radix Select, which supplies the listbox semantics, keyboard support
 * (arrows, Home/End, type to jump, Escape), focus return and collision-aware
 * positioning. This file only adds the look.
 */
export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SelectProps<T>) {
  // Radix reports a plain string. Look the option up rather than cast it.
  function handleValueChange(next: string) {
    const option = options.find((candidate) => candidate.value === next)
    if (option) onChange(option.value)
  }

  return (
    <Primitive.Root value={value} onValueChange={handleValueChange}>
      <Primitive.Trigger
        aria-label={label}
        className={cn(
          'group inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface py-2 pr-2 pl-3 text-sm whitespace-nowrap text-muted hover:text-fg data-[state=open]:text-fg',
          className,
        )}
      >
        <Primitive.Value />
        <Primitive.Icon className="text-subtle transition-transform group-data-[state=open]:rotate-180">
          <ChevronDownIcon width={16} height={16} />
        </Primitive.Icon>
      </Primitive.Trigger>

      <Primitive.Portal>
        <Primitive.Content
          position="popper"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="popover-in z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-xl border border-line bg-surface p-1 text-sm text-fg shadow-lg shadow-shadow"
        >
          <Primitive.Viewport>
            {options.map((option) => (
              <Primitive.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-pointer items-center rounded-lg py-2 pr-3 pl-8 outline-none select-none data-highlighted:bg-raised data-[state=checked]:font-medium"
              >
                <Primitive.ItemIndicator className="absolute left-2 inline-flex text-accent">
                  <CheckIcon width={16} height={16} />
                </Primitive.ItemIndicator>
                <Primitive.ItemText>{option.label}</Primitive.ItemText>
              </Primitive.Item>
            ))}
          </Primitive.Viewport>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  )
}
