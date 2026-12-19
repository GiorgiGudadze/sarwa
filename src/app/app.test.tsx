import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '@/lib/constants'
import { useLayoutStore } from '@/stores/layout'
import { mockApi, requestedPaths } from '@/test/mock-api'
import { renderApp } from '@/test/render-app'

// The chart draws on a canvas, which jsdom does not implement. Its behaviour
// is covered by the end-to-end test; here it only needs to show what it was given.
vi.mock('@/components/PriceChart', () => ({
  default: ({
    history,
    live,
    onSelectRange,
    onZoomOut,
  }: {
    history: { symbol: string; range: string | null; points: { t: number }[] }
    live: boolean
    onSelectRange: (startMs: number, endMs: number, reachesNow: boolean) => void
    onZoomOut: () => void
  }) => (
    <div data-testid="chart">
      {history.symbol} {history.range ?? 'custom'} {live ? 'live' : 'fixed'}
      {/* Stand-ins for the gestures, which need a real canvas: e2e drags for real. */}
      <button
        type="button"
        onClick={() => onSelectRange(history.points[0]!.t, history.points[1]!.t, false)}
      >
        Drag across the first two points
      </button>
      <button type="button" onClick={onZoomOut}>
        Double-click the chart
      </button>
    </div>
  ),
}))

/** The stock list. The page beside it can mention the same symbols, so queries are scoped. */
async function findList() {
  const sidebar = screen.getByRole('complementary', { name: 'Stocks' })
  await within(sidebar).findByRole('list')
  return within(sidebar)
}

/** The symbols in the list, in the order they are shown. */
function symbolsIn(list: { getAllByRole: (role: string) => HTMLElement[] }): (string | null)[] {
  return list.getAllByRole('listitem').map((item) => item.querySelector('a p')?.textContent ?? null)
}

/**
 * Lets a test answer some requests itself. `respond` gets the path and the usual
 * answer; whatever it returns (or awaits) is what the app receives.
 */
function intercept(
  fetchMock: ReturnType<typeof mockApi>,
  respond: (path: string, usual: () => Promise<Response>) => Promise<Response>,
) {
  const answer = fetchMock.getMockImplementation()
  if (!answer) throw new Error('mockApi() has no implementation to wrap')
  fetchMock.mockImplementation((input) => respond(String(input), () => answer(input)))
}

const historyRequests = (fetchMock: ReturnType<typeof mockApi>) =>
  requestedPaths(fetchMock).filter((path) => path.includes('/history'))

describe('stock list', () => {
  it('shows each stock with its price and day change', async () => {
    mockApi()
    renderApp()
    const list = await findList()

    const apple = list.getByRole('link', { name: /AAPL/ })
    expect(apple).toHaveTextContent('Apple Inc.')
    expect(apple).toHaveTextContent('$204.00')
    expect(apple).toHaveTextContent('+2.00%')
    expect(list.getByRole('link', { name: /MSFT/ })).toHaveTextContent('-1.00%')
  })

  it('subscribes to the stocks on screen and updates them as ticks arrive', async () => {
    mockApi()
    const app = renderApp()
    const list = await findList()

    app.connect()
    await waitFor(() =>
      expect(app.socket.sent).toContainEqual({
        type: 'subscribe',
        symbols: expect.arrayContaining(['AAPL', 'MSFT', 'TSLA']),
      }),
    )

    app.pushPrices({ AAPL: 210 })

    const apple = list.getByRole('link', { name: /AAPL/ })
    expect(apple).toHaveTextContent('$210.00')
    expect(apple).toHaveTextContent('+5.00%')
    expect(list.getByRole('link', { name: /MSFT/ })).toHaveTextContent('$396.00')
  })

  it('filters by symbol or company name', async () => {
    mockApi()
    const { user } = renderApp()
    const list = await findList()

    await user.type(list.getByRole('searchbox', { name: 'Search stocks' }), 'micro')
    await waitFor(() => expect(symbolsIn(list)).toEqual(['MSFT']))

    await user.clear(list.getByRole('searchbox'))
    await user.type(list.getByRole('searchbox'), 'zzz')
    expect(await list.findByText('No matches')).toBeInTheDocument()
  })

  it('sorts by day change', async () => {
    mockApi()
    const { user } = renderApp()
    const list = await findList()
    expect(symbolsIn(list)).toEqual(['AAPL', 'MSFT', 'TSLA'])

    const sortBy = list.getByRole('combobox', { name: 'Sort by' })
    expect(sortBy).toHaveTextContent('Symbol A–Z')

    // The menu opens in a portal, outside the list.
    await user.click(sortBy)
    await user.click(await screen.findByRole('option', { name: 'Top gainers' }))
    expect(symbolsIn(list)).toEqual(['TSLA', 'AAPL', 'MSFT'])
    expect(sortBy).toHaveTextContent('Top gainers')

    await user.click(sortBy)
    await user.click(await screen.findByRole('option', { name: 'Top losers' }))
    expect(symbolsIn(list)).toEqual(['MSFT', 'AAPL', 'TSLA'])
  })

  it('sorts from the keyboard, and closing the menu returns focus to it', async () => {
    mockApi()
    const { user } = renderApp()
    const list = await findList()
    const sortBy = list.getByRole('combobox', { name: 'Sort by' })

    act(() => sortBy.focus())
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('listbox')).toBeInTheDocument()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(symbolsIn(list)).toEqual(['TSLA', 'AAPL', 'MSFT'])
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(sortBy).toHaveFocus()

    await user.keyboard('{Enter}')
    await screen.findByRole('listbox')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(sortBy).toHaveFocus()
    expect(symbolsIn(list)).toEqual(['TSLA', 'AAPL', 'MSFT'])
  })

  it('offers a retry when the list fails to load', async () => {
    const fetchMock = mockApi()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const { user } = renderApp()
    const sidebar = within(screen.getByRole('complementary', { name: 'Stocks' }))

    expect(await sidebar.findByRole('alert')).toHaveTextContent("Couldn't load stocks")

    await user.click(sidebar.getByRole('button', { name: 'Try again' }))
    expect(await sidebar.findByRole('link', { name: /AAPL/ })).toBeInTheDocument()
  })
})

describe('watchlist', () => {
  it('starts empty and says how to fill it', async () => {
    mockApi()
    const { user } = renderApp()
    const list = await findList()

    await user.click(list.getByRole('radio', { name: 'Watchlist (0)' }))

    expect(list.getByText('Your watchlist is empty')).toBeInTheDocument()
  })

  it('stars a stock, lists it under Watchlist, and remembers it', async () => {
    mockApi()
    const { user } = renderApp()
    const list = await findList()

    await user.click(list.getByRole('button', { name: 'Add TSLA to watchlist' }))
    await user.click(list.getByRole('radio', { name: 'Watchlist (1)' }))

    expect(symbolsIn(list)).toEqual(['TSLA'])
    expect(localStorage.getItem(STORAGE_KEYS.watchlist)).toContain('TSLA')

    await user.click(list.getByRole('button', { name: 'Remove TSLA from watchlist' }))
    expect(list.getByText('Your watchlist is empty')).toBeInTheDocument()
  })

  it('shows the same star on the list and on the stock page', async () => {
    mockApi()
    const { user } = renderApp('/stocks/AAPL')
    const list = await findList()
    const page = within(screen.getByRole('main'))

    await user.click(await page.findByRole('button', { name: 'Add AAPL to watchlist' }))

    expect(page.getByRole('button', { name: 'Remove AAPL from watchlist' })).toHaveTextContent(
      'Watching',
    )
    expect(list.getByRole('button', { name: 'Remove AAPL from watchlist' })).toBeInTheDocument()
  })
})

describe('stock page', () => {
  it('opens from the list with the stock, its change over the period and its chart', async () => {
    mockApi()
    const { user, router } = renderApp()
    const list = await findList()

    await user.click(list.getByRole('link', { name: /TSLA/ }))

    const page = within(screen.getByRole('main'))
    expect(await page.findByRole('heading', { name: 'TSLA' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/stocks/TSLA')
    expect(await page.findByTestId('chart')).toHaveTextContent('TSLA 1D')
    expect(page.getByText('+$30.00 (+10.00%)')).toBeInTheDocument()
    expect(page.getByText('past day')).toBeInTheDocument()
    expect(await page.findByText('$3.2T')).toBeInTheDocument()
  })

  it('follows the live price in the headline and the period stats', async () => {
    mockApi()
    const app = renderApp('/stocks/AAPL')
    const page = within(screen.getByRole('main'))
    await page.findByTestId('chart')
    app.connect()

    app.pushPrices({ AAPL: 220 })

    expect(page.getByText('+$20.00 (+10.00%)')).toBeInTheDocument()
    const high = page.getByText('1D high').parentElement
    expect(high).toHaveTextContent('$220.00')
  })

  it('switches period: fetches that history and puts the period in the URL', async () => {
    const fetchMock = mockApi()
    const { user, router } = renderApp('/stocks/AAPL')
    const page = within(screen.getByRole('main'))
    await page.findByTestId('chart')

    await user.click(page.getByRole('radio', { name: '1W' }))

    await waitFor(() => expect(page.getByTestId('chart')).toHaveTextContent('AAPL 1W'))
    expect(requestedPaths(fetchMock)).toContain('/api/stocks/AAPL/history?range=1W')
    expect(router.state.location.search).toBe('?range=1W')
    expect(page.getByText('past week')).toBeInTheDocument()
  })

  it('opens on the period named in the URL', async () => {
    mockApi()
    renderApp('/stocks/AAPL?range=1Y')
    const page = within(screen.getByRole('main'))

    expect(await page.findByTestId('chart')).toHaveTextContent('AAPL 1Y')
    expect(page.getByRole('radio', { name: '1Y' })).toBeChecked()
  })

  it("shows nothing from the old period under the new period's name while it loads", async () => {
    const fetchMock = mockApi()
    const { user } = renderApp('/stocks/AAPL')
    const page = within(screen.getByRole('main'))
    await page.findByTestId('chart')
    expect(page.getByText('+$4.00 (+2.00%)')).toBeInTheDocument()

    let arrive = () => {}
    const held = new Promise<void>((resolve) => (arrive = resolve))
    intercept(fetchMock, async (path, usual) => {
      if (path.includes('range=1Y')) await held
      return usual()
    })
    await user.click(page.getByRole('radio', { name: '1Y' }))

    // The chart keeps the day on screen, marked busy; the figures wait for the year.
    expect(page.getByTestId('chart')).toHaveTextContent('AAPL 1D')
    expect(page.getByRole('img', { name: 'AAPL price chart, loading' })).toHaveAttribute(
      'aria-busy',
      'true',
    )
    expect(page.queryByText('past year')).not.toBeInTheDocument()
    expect(page.queryByText('+$4.00 (+2.00%)')).not.toBeInTheDocument()
    expect(page.getByText('1Y open').parentElement).not.toHaveTextContent('$')

    arrive()
    expect(await page.findByText('past year')).toBeInTheDocument()
    expect(page.getByText('+$4.00 (+2.00%)')).toBeInTheDocument()
    expect(page.getByText('1Y open').parentElement).toHaveTextContent('$200.00')
  })

  it('keeps a live period current by fetching it again every step', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetchMock = mockApi()
    renderApp('/stocks/AAPL')
    await within(screen.getByRole('main')).findByTestId('chart')
    expect(historyRequests(fetchMock)).toHaveLength(1)

    // The fixture's points are five minutes apart.
    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000))
    await waitFor(() => expect(historyRequests(fetchMock)).toHaveLength(2))
    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000))
    await waitFor(() => expect(historyRequests(fetchMock)).toHaveLength(3))
  })

  it('does not fetch a period in the past again: it cannot change', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetchMock = mockApi()
    const to = Date.now() - 60 * 60_000
    renderApp(`/stocks/AAPL?from=${to - 60 * 60_000}&to=${to}`)
    const page = within(screen.getByRole('main'))
    expect(await page.findByTestId('chart')).toHaveTextContent('AAPL custom fixed')

    await act(() => vi.advanceTimersByTimeAsync(15 * 60_000))
    expect(historyRequests(fetchMock)).toHaveLength(1)
  })

  it('says so when the 52-week range and market cap fail to load, and can try again', async () => {
    const fetchMock = mockApi()
    let failing = true
    intercept(fetchMock, async (path, usual) =>
      path === '/api/stocks/AAPL' && failing
        ? Response.json({ error: { code: 'internal', message: 'boom' } }, { status: 500 })
        : usual(),
    )
    const { user } = renderApp()
    const list = await findList()
    await user.click(list.getByRole('link', { name: /AAPL/ }))
    const page = within(screen.getByRole('main'))

    // The list already had the stock, so the page stands on that.
    expect(await page.findByRole('heading', { name: 'AAPL' })).toBeInTheDocument()
    expect(await page.findByRole('alert')).toHaveTextContent(
      "Couldn't load the 52-week range and market cap.",
    )
    expect(page.getByText('Market cap').parentElement).toHaveTextContent('Unavailable')
    expect(page.getByText('1D open').parentElement).toHaveTextContent('$200.00')

    failing = false
    await user.click(page.getByRole('button', { name: 'Try again' }))
    expect(await page.findByText('$3.2T')).toBeInTheDocument()
    expect(page.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says so when the symbol is not listed', async () => {
    mockApi()
    renderApp('/stocks/NOPE')
    const page = within(screen.getByRole('main'))

    expect(await page.findByText("We don't list “NOPE”")).toBeInTheDocument()
  })
})

describe('time range', () => {
  const HOUR = 60 * 60 * 1000

  /** The window of the last history request, as epoch milliseconds. */
  function lastWindow(fetchMock: ReturnType<typeof mockApi>) {
    const path = requestedPaths(fetchMock).findLast((each) => each.includes('/history?'))
    const params = new URL(path ?? '', 'http://localhost').searchParams
    return { from: Number(params.get('from')), to: Number(params.get('to')) }
  }

  async function openPicker(user: ReturnType<typeof renderApp>['user'], name: RegExp) {
    const page = within(screen.getByRole('main'))
    await page.findByTestId('chart')
    await user.click(page.getByRole('button', { name }))
    return within(await screen.findByRole('dialog', { name: 'Time range' }))
  }

  it('picks a quick range: fetches that window, names it, and keeps following live prices', async () => {
    const fetchMock = mockApi()
    const app = renderApp('/stocks/AAPL')
    const page = within(screen.getByRole('main'))
    const picker = await openPicker(app.user, /custom time range/i)

    await app.user.click(picker.getByRole('button', { name: 'Last 15 minutes' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(app.router.state.location.search).toBe('?from=now-15m&to=now')
    await waitFor(() => expect(page.getByTestId('chart')).toHaveTextContent('AAPL custom live'))
    const window = lastWindow(fetchMock)
    expect(window.to - window.from).toBe(15 * 60 * 1000)
    expect(page.getByRole('button', { name: 'Time range: Last 15 minutes' })).toBeInTheDocument()
    expect(page.getByRole('radio', { name: '1D' })).not.toBeChecked()
    expect(page.getByText('past 15 minutes')).toBeInTheDocument()

    app.connect()
    app.pushPrices({ AAPL: 220 })
    expect(page.getByText('Period high').parentElement).toHaveTextContent('$220.00')
  })

  it('finds a quick range by search, and Enter picks the first match', async () => {
    mockApi()
    const app = renderApp('/stocks/AAPL')
    const picker = await openPicker(app.user, /custom time range/i)

    await app.user.type(picker.getByRole('searchbox', { name: 'Search quick ranges' }), 'hour')
    expect(
      picker.getAllByRole('button', { name: /^Last/ }).map((each) => each.textContent),
    ).toEqual(['Last 1 hour', 'Last 3 hours', 'Last 6 hours', 'Last 12 hours', 'Last 24 hours'])
    await app.user.keyboard('{Enter}')

    expect(app.router.state.location.search).toBe('?from=now-1h&to=now')
  })

  it('applies a typed range, and explains what is wrong with one it cannot show', async () => {
    mockApi()
    const app = renderApp('/stocks/AAPL')
    const picker = await openPicker(app.user, /custom time range/i)
    const from = picker.getByRole('textbox', { name: 'From' })
    // It starts from the preset on screen.
    expect(from).toHaveValue('1d ago')
    expect(picker.getByRole('textbox', { name: 'To' })).toHaveValue('now')

    await app.user.clear(from)
    await app.user.type(from, 'last tuesday')
    await app.user.click(picker.getByRole('button', { name: 'Apply time range' }))
    expect(from).toBeInvalid()
    expect(from).toHaveAccessibleDescription(/Use now, 15m ago, or a date/)
    expect(from).toHaveFocus()

    await app.user.clear(from)
    await app.user.type(from, '30s ago')
    await app.user.click(picker.getByRole('button', { name: 'Apply time range' }))
    expect(from).toHaveAccessibleDescription('From must be at least a minute before To.')

    await app.user.clear(from)
    await app.user.type(from, '2 hours ago')
    expect(from).toBeValid()
    await app.user.click(picker.getByRole('button', { name: 'Apply time range' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(app.router.state.location.search).toBe('?from=now-2h&to=now')
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: 'Time range: Last 2 hours' }),
    ).toHaveFocus()
  })

  it('moves the window earlier without closing, then live again when moved back to now', async () => {
    const fetchMock = mockApi()
    const app = renderApp('/stocks/AAPL?from=now-1h&to=now')
    const picker = await openPicker(app.user, /time range: last 1 hour/i)
    expect(picker.getByRole('button', { name: 'Move later' })).toBeDisabled()

    await app.user.click(picker.getByRole('button', { name: 'Move earlier' }))

    expect(app.router.state.location.search).toMatch(/^\?from=\d+&to=\d+$/)
    // The fields now hold the window's exact ends.
    expect(picker.getByRole('textbox', { name: 'To' })).toHaveDisplayValue(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/,
    )
    await waitFor(() => {
      const window = lastWindow(fetchMock)
      expect(window.to - window.from).toBe(HOUR)
    })
    expect(within(screen.getByRole('main')).getByTestId('chart')).toHaveTextContent(
      'AAPL custom fixed',
    )

    await app.user.click(picker.getByRole('button', { name: 'Move later' }))
    expect(app.router.state.location.search).toBe('?from=now-1h&to=now')
  })

  it('shows a window in the past as a snapshot that live prices do not change', async () => {
    mockApi()
    const now = Date.now()
    const app = renderApp(`/stocks/AAPL?from=${now - 3 * HOUR}&to=${now - HOUR}`)
    const page = within(screen.getByRole('main'))
    expect(await page.findByTestId('chart')).toHaveTextContent('AAPL custom fixed')
    expect(page.getByRole('button', { name: /^Time range: .+ – .+$/ })).toBeInTheDocument()
    expect(page.getByText('+$4.00 (+2.00%)')).toBeInTheDocument()

    app.connect()
    app.pushPrices({ AAPL: 220 })

    // The headline price is live; the change is the window's own.
    expect(page.getByText('$220.00')).toBeInTheDocument()
    expect(page.getByText('+$4.00 (+2.00%)')).toBeInTheDocument()
    expect(page.getByText('Period high').parentElement).toHaveTextContent('$204.00')
  })

  it('zooms into a span dragged across the chart, and Back undoes it', async () => {
    const fetchMock = mockApi()
    const app = renderApp('/stocks/AAPL?range=1W')
    const page = within(screen.getByRole('main'))
    await page.findByTestId('chart')

    await app.user.click(page.getByRole('button', { name: 'Drag across the first two points' }))

    expect(app.router.state.location.search).toMatch(/^\?from=\d+&to=\d+$/)
    await waitFor(() => expect(page.getByTestId('chart')).toHaveTextContent('AAPL custom fixed'))
    const window = lastWindow(fetchMock)
    expect(window.to - window.from).toBe(5 * 60 * 1000)
    expect(page.getByRole('button', { name: /^Time range: .+ – .+$/ })).toBeInTheDocument()

    act(() => void app.router.navigate(-1))
    expect(app.router.state.location.search).toBe('?range=1W')
    expect(page.getByRole('radio', { name: '1W' })).toBeChecked()
  })

  it('zooms out on double-click, to twice the window on screen', async () => {
    const fetchMock = mockApi()
    const app = renderApp('/stocks/AAPL?from=now-1h&to=now')
    const page = within(screen.getByRole('main'))
    await waitFor(() => expect(page.getByTestId('chart')).toHaveTextContent('AAPL custom live'))
    const before = lastWindow(fetchMock)

    await app.user.click(page.getByRole('button', { name: 'Double-click the chart' }))

    await waitFor(() => {
      const after = lastWindow(fetchMock)
      expect(after.to - after.from).toBe(2 * (before.to - before.from))
    })
  })

  it('goes back to a preset, clearing the custom range', async () => {
    mockApi()
    const app = renderApp('/stocks/AAPL?from=now-15m&to=now')
    const page = within(screen.getByRole('main'))
    await page.findByTestId('chart')

    await app.user.click(page.getByRole('radio', { name: '1W' }))

    expect(app.router.state.location.search).toBe('?range=1W')
    expect(page.getByRole('button', { name: 'Custom time range' })).toBeInTheDocument()
  })

  it('names "Today so far" as that, and marks it as the range in use', async () => {
    // Only the clock: late enough in the day that today is a window worth showing.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 19, 16, 42))
    mockApi()
    const app = renderApp('/stocks/AAPL')
    const page = within(screen.getByRole('main'))
    const picker = await openPicker(app.user, /custom time range/i)

    await app.user.click(picker.getByRole('button', { name: 'Today so far' }))

    const trigger = await page.findByRole('button', { name: 'Time range: Today so far' })
    expect(await page.findByText('today so far')).toBeInTheDocument()

    await app.user.click(trigger)
    const reopened = within(await screen.findByRole('dialog', { name: 'Time range' }))
    expect(reopened.getByRole('button', { name: 'Today so far' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('explains a link that reaches too far back to be a date, without asking the server', async () => {
    const fetchMock = mockApi()
    renderApp('/stocks/AAPL?from=now-99999999999999999999y&to=now')
    const page = within(screen.getByRole('main'))

    expect(await page.findByText("Can't show this time range")).toBeInTheDocument()
    expect(page.getByText(/History goes back ten years/)).toBeInTheDocument()
    expect(historyRequests(fetchMock)).toHaveLength(0)
  })

  it('says why a time range from a link cannot be shown', async () => {
    const fetchMock = mockApi()
    renderApp('/stocks/AAPL?from=now-1h&to=now-2h')
    const page = within(screen.getByRole('main'))

    expect(await page.findByText("Can't show this time range")).toBeInTheDocument()
    expect(page.getByText(/From must be at least a minute before To/)).toBeInTheDocument()
    expect(requestedPaths(fetchMock).some((path) => path.includes('/history?from='))).toBe(false)
  })
})

describe('connection', () => {
  it('shows the connection state and refetches after a reconnect', async () => {
    const fetchMock = mockApi()
    const app = renderApp()
    await findList()
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Connecting…')

    app.connect()
    expect(screen.getByText('Live')).toBeInTheDocument()
    const requestsBefore = fetchMock.mock.calls.length

    vi.useFakeTimers()
    try {
      app.dropConnection()
      expect(screen.getByText('Reconnecting…')).toBeInTheDocument()
      vi.advanceTimersByTime(1000)
      app.connect()
    } finally {
      vi.useRealTimers()
    }

    expect(screen.getByText('Live')).toBeInTheDocument()
    expect(app.sockets).toHaveLength(2)
    expect(app.socket.sent).toContainEqual({
      type: 'subscribe',
      symbols: expect.arrayContaining(['AAPL', 'MSFT', 'TSLA']),
    })
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(requestsBefore))
  })
})

describe('stock list width', () => {
  it('can be resized from the keyboard, and the width is remembered', async () => {
    mockApi()
    const app = renderApp()
    await findList()
    const handle = screen.getByRole('separator', { name: 'Resize stock list' })
    expect(handle).toHaveAttribute('aria-valuenow', '400')

    // A keyboard user reaches it with Tab; where it sits in the tab order is not the point here.
    act(() => handle.focus())
    await app.user.keyboard('{ArrowRight}{ArrowRight}')
    expect(handle).toHaveAttribute('aria-valuenow', '432')
    await app.user.keyboard('{End}')
    expect(handle).toHaveAttribute('aria-valuenow', '560')
    await app.user.keyboard('{Home}')
    expect(handle).toHaveAttribute('aria-valuenow', '320')

    // Saved once the key presses stop, not on each one.
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.layout) ?? '{}')).toMatchObject({
        state: { listWidth: 320 },
      }),
    )
  })

  it('starts at the remembered width, and a double-click puts it back', async () => {
    localStorage.setItem(
      STORAGE_KEYS.layout,
      JSON.stringify({ state: { listWidth: 480 }, version: 1 }),
    )
    await useLayoutStore.persist.rehydrate()
    mockApi()
    const app = renderApp()
    await findList()
    const handle = screen.getByRole('separator', { name: 'Resize stock list' })
    expect(handle).toHaveAttribute('aria-valuenow', '480')

    await app.user.dblClick(handle)
    expect(handle).toHaveAttribute('aria-valuenow', '400')
  })
})
