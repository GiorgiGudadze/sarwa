import * as Primitive from '@radix-ui/react-popover'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface PopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The button that opens it. It receives the open state and ARIA attributes. */
  trigger: ReactElement
  /** Accessible name of the popup. */
  label: string
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  className?: string
}

/**
 * A panel anchored to a button, in the app's look. Built on Radix Popover,
 * which handles focus (into the panel on open, back to the button on close),
 * Escape and outside clicks, and keeping the panel on screen.
 * The content is unmounted while closed, so its state starts fresh on each open.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  label,
  children,
  align = 'start',
  className,
}: PopoverProps) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          aria-label={label}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            'popover-in z-50 max-h-(--radix-popover-content-available-height) max-w-(--radix-popover-content-available-width) overflow-y-auto rounded-xl border border-line bg-surface text-fg shadow-lg shadow-shadow outline-none',
            className,
          )}
        >
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  )
}
