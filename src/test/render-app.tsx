import { QueryClient } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { onTestFinished } from 'vitest'
import type { Tick } from '@contract'
import { createRealtime } from '@/api/realtime/create-realtime'
import { App } from '@/app/App'
import { routes } from '@/app/routes'
import { createSocketFactory } from './fake-socket'
import { SNAPSHOT_TS } from './fixtures'

/**
 * Renders the whole app at `route` with an in-memory router and a fake socket.
 * Pair it with `mockApi()` for the REST side.
 */
export function renderApp(route = '/') {
  const sockets = createSocketFactory()
  const realtime = createRealtime({ url: 'ws://test/ws', createSocket: sockets.createSocket })
  realtime.client.start()
  onTestFinished(() => realtime.client.stop())

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(routes, { initialEntries: [route] })
  render(<App router={router} queryClient={queryClient} realtime={realtime} />)

  let tickCount = 0
  return {
    router,
    user: userEvent.setup(),
    /** The socket currently in use (a new one after each reconnect). */
    get socket() {
      return sockets.latest
    },
    sockets: sockets.sockets,
    /** The server accepts the pending connection. */
    connect() {
      act(() => sockets.latest.acceptConnection())
    },
    /** The server pushes prices; each call is later than the fixtures and the call before. */
    pushPrices(prices: Record<string, number>) {
      tickCount += 1
      const ts = SNAPSHOT_TS + tickCount * 1000
      const ticks: Tick[] = Object.entries(prices).map(([symbol, price]) => ({ symbol, price, ts }))
      act(() => sockets.latest.receive({ type: 'ticks', ticks }))
    },
    dropConnection() {
      act(() => sockets.latest.drop())
    },
  }
}
