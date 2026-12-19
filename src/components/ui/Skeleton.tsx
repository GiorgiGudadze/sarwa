import { cn } from '@/lib/cn'

/**
 * A placeholder block shown while content loads. Size it with `className`.
 * It is a span so it can stand in for text inside a paragraph or a table cell.
 */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block animate-pulse rounded-md bg-raised', className)} />
}
