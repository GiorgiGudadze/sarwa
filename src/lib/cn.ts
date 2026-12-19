/** Joins class names, skipping falsy entries: `cn('a', active && 'b')`. */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}
