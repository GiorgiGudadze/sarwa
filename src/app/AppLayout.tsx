import type { CSSProperties } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { ConnectionIndicator } from '@/components/ConnectionIndicator'
import { StockList } from '@/components/StockList'
import { ThemeToggle } from '@/components/ThemeToggle'
import { LogoMark } from '@/components/ui/icons'
import { ResizeHandle } from '@/components/ui/ResizeHandle'
import { useConnectionStatus } from '@/hooks/useConnectionStatus'
import { useRefetchOnReconnect } from '@/hooks/useRefetchOnReconnect'
import { cn } from '@/lib/cn'
import { LIST_WIDTH_BOUNDS, useLayoutStore } from '@/stores/layout'

const LIST_ID = 'stock-list'

/**
 * The app frame: a header, the stock list, and the routed page.
 *
 * On wide screens the list and the page sit side by side. On narrow ones they
 * are separate screens: the list at `/`, the page everywhere else. The list
 * stays mounted either way, so its search and scroll position survive a visit
 * to a stock. On wide screens the list's width can be dragged and is remembered.
 */
export function AppLayout() {
  useRefetchOnReconnect()
  const isLive = useConnectionStatus() === 'open'
  const isHome = useLocation().pathname === '/'
  const listWidth = useLayoutStore((state) => state.listWidth)
  const setListWidth = useLayoutStore((state) => state.setListWidth)
  const resetListWidth = useLayoutStore((state) => state.resetListWidth)

  return (
    <div data-live={isLive} className="flex h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-4">
        <Link to="/" className="flex items-center gap-2 rounded-lg text-lg font-semibold">
          <LogoMark width={28} height={28} />
          Sarwa
        </Link>
        <div className="flex items-center gap-2">
          <ConnectionIndicator />
          <ThemeToggle />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside
          id={LIST_ID}
          aria-label="Stocks"
          // Only wide screens read the width; on narrow ones the list fills the screen.
          style={{ '--list-width': `${listWidth}px` } as CSSProperties}
          className={cn(
            'w-full flex-col border-line bg-surface lg:flex lg:w-(--list-width) lg:shrink-0 lg:border-r',
            isHome ? 'flex' : 'hidden',
          )}
        >
          <StockList />
        </aside>
        <ResizeHandle
          label="Resize stock list"
          controls={LIST_ID}
          value={listWidth}
          bounds={LIST_WIDTH_BOUNDS}
          onResize={setListWidth}
          onReset={resetListWidth}
          className="hidden lg:block"
        />
        <main
          id="main"
          tabIndex={-1}
          className={cn('min-w-0 flex-1 overflow-y-auto outline-none', isHome && 'hidden lg:block')}
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
