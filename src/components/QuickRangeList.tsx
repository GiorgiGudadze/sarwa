import { useState } from 'react'
import { SearchIcon } from '@/components/ui/icons'
import { filterQuickRanges, type QuickRange } from '@/lib/time-window'

interface QuickRangeListProps {
  /** The label of the quick range on the chart, if one is. */
  activeLabel: string | undefined
  onPick: (range: QuickRange) => void
}

/** Common ranges, one click each, with a search box. Enter in the box picks the first match. */
export function QuickRangeList({ activeLabel, onPick }: QuickRangeListProps) {
  const [query, setQuery] = useState('')
  const matches = filterQuickRanges(query)

  return (
    <div className="flex min-h-0 flex-col border-b border-line sm:border-r sm:border-b-0">
      <label className="relative block border-b border-line">
        <span className="sr-only">Search quick ranges</span>
        <SearchIcon
          width={16}
          height={16}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            const first = matches[0]
            if (event.key === 'Enter' && first) {
              event.preventDefault()
              onPick(first)
            }
          }}
          placeholder="Search quick ranges"
          autoComplete="off"
          className="w-full bg-transparent py-2.5 pr-3 pl-9 text-sm -outline-offset-2 placeholder:text-subtle"
        />
      </label>
      <ul aria-label="Quick ranges" className="max-h-44 overflow-y-auto p-1 sm:max-h-80">
        {matches.map((range) => (
          <li key={range.label}>
            <button
              type="button"
              onClick={() => onPick(range)}
              aria-current={range.label === activeLabel ? 'true' : undefined}
              className="w-full rounded-lg px-3 py-2 text-left text-sm -outline-offset-2 hover:bg-raised aria-[current=true]:bg-raised aria-[current=true]:font-medium"
            >
              {range.label}
            </button>
          </li>
        ))}
        {matches.length === 0 && (
          <li className="px-3 py-2 text-sm text-muted">No quick range matches “{query}”.</li>
        )}
      </ul>
    </div>
  )
}
