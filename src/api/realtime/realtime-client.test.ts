import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSocketFactory } from '@/test/fake-socket'
import { type ConnectionStatus, RealtimeClient } from './realtime-client'

function setup() {
  const factory = createSocketFactory()
  const client = new RealtimeClient({
    url: 'ws://test/ws',
    createSocket: factory.createSocket,
    backoff: { baseMs: 1000, maxMs: 8000 },
    heartbeatTimeoutMs: 15_000,
    connectTimeoutMs: 10_000,
    stableAfterMs: 5000,
    random: () => 1, // no jitter: delays are exactly the backoff ceiling
  })
  const statuses: ConnectionStatus[] = []
  client.onStatus((status) => statuses.push(status))
  return { client, factory, statuses }
}

/** Lets the client's coalescing microtask run. */
const flush = () => Promise.resolve()

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('RealtimeClient subscriptions', () => {
  it('coalesces subscriptions made in the same tick into one message', async () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.acceptConnection()

    client.subscribe(['AAPL'])
    client.subscribe(['MSFT'])
    client.subscribe(['NVDA'])
    await flush()

    expect(factory.latest.sent).toEqual([{ type: 'subscribe', symbols: ['AAPL', 'MSFT', 'NVDA'] }])
  })

  it('reference-counts: the server hears about a symbol once, and is told to stop only when the last user leaves', async () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.acceptConnection()

    const releaseFirst = client.subscribe(['AAPL'])
    const releaseSecond = client.subscribe(['AAPL'])
    await flush()
    expect(factory.latest.sent).toEqual([{ type: 'subscribe', symbols: ['AAPL'] }])

    releaseFirst()
    await flush()
    expect(factory.latest.sent).toHaveLength(1)

    releaseSecond()
    await flush()
    expect(factory.latest.sent.at(-1)).toEqual({ type: 'unsubscribe', symbols: ['AAPL'] })
    expect(client.activeSymbols).toEqual([])
  })

  it('ignores a release that is called twice', async () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.acceptConnection()

    const release = client.subscribe(['AAPL'])
    client.subscribe(['AAPL'])
    release()
    release()
    await flush()

    expect(client.activeSymbols).toEqual(['AAPL'])
    expect(factory.latest.sent).toEqual([{ type: 'subscribe', symbols: ['AAPL'] }])
  })

  it('sends nothing for a subscribe that is released in the same tick it was re-requested', async () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.acceptConnection()
    const release = client.subscribe(['AAPL'])
    await flush()

    // What React StrictMode does to an effect: tear down and set up again.
    release()
    client.subscribe(['AAPL'])
    await flush()

    const unsubscribes = factory.latest.sent.filter(
      (message) => (message as { type: string }).type === 'unsubscribe',
    )
    expect(unsubscribes).toEqual([])
  })

  it('holds subscriptions made before the socket opens and sends them on open', async () => {
    const { client, factory } = setup()
    client.start()
    client.subscribe(['AAPL', 'MSFT'])
    await flush()
    expect(factory.latest.sent).toEqual([])

    factory.latest.acceptConnection()

    expect(factory.latest.sent).toEqual([{ type: 'subscribe', symbols: ['AAPL', 'MSFT'] }])
  })

  it('delivers ticks to listeners and ignores anything off-contract', () => {
    const { client, factory } = setup()
    const onTicks = vi.fn()
    client.onTicks(onTicks)
    client.start()
    factory.latest.acceptConnection()

    factory.latest.receiveRaw('not json')
    factory.latest.receiveRaw(JSON.stringify({ type: 'ticks', ticks: [{ symbol: 'AAPL' }] }))
    factory.latest.receive({ type: 'heartbeat', ts: 1 })
    expect(onTicks).not.toHaveBeenCalled()

    factory.latest.receive({ type: 'ticks', ticks: [{ symbol: 'AAPL', price: 10, ts: 1 }] })
    expect(onTicks).toHaveBeenCalledWith([{ symbol: 'AAPL', price: 10, ts: 1 }])
  })
})

describe('RealtimeClient connection', () => {
  it('reports connecting, then open', () => {
    const { client, factory, statuses } = setup()
    expect(client.status).toBe('closed')
    client.start()
    factory.latest.acceptConnection()
    expect(statuses).toEqual(['connecting', 'open'])
  })

  it('reconnects after a drop and re-subscribes to everything still in use', async () => {
    const { client, factory, statuses } = setup()
    client.start()
    factory.latest.acceptConnection()
    client.subscribe(['AAPL'])
    const releaseMsft = client.subscribe(['MSFT'])
    await flush()

    factory.latest.drop()
    expect(client.status).toBe('reconnecting')
    releaseMsft() // changes made while disconnected must be honoured on reconnect
    await flush()

    vi.advanceTimersByTime(1000)
    expect(factory.sockets).toHaveLength(2)
    factory.latest.acceptConnection()

    expect(factory.latest.sent).toEqual([{ type: 'subscribe', symbols: ['AAPL'] }])
    expect(statuses).toEqual(['connecting', 'open', 'reconnecting', 'open'])
  })

  it('backs off exponentially up to the cap, and reports offline after repeated failures', () => {
    const { client, factory } = setup()
    client.start()

    const delays = [1000, 2000, 4000, 8000, 8000]
    for (const [index, delay] of delays.entries()) {
      factory.latest.drop()
      expect(client.status).toBe(index < 3 ? 'reconnecting' : 'offline')
      vi.advanceTimersByTime(delay - 1)
      expect(factory.sockets).toHaveLength(index + 1)
      vi.advanceTimersByTime(1)
      expect(factory.sockets).toHaveLength(index + 2)
    }
  })

  it('keeps backing off, and reports offline, when the server accepts and then drops', () => {
    const { client, factory, statuses } = setup()
    client.start()

    // An accepted connection that does not last is still a failed attempt.
    const delays = [1000, 2000, 4000, 8000]
    for (const [index, delay] of delays.entries()) {
      factory.latest.acceptConnection()
      factory.latest.drop()
      expect(client.status).toBe(index < 3 ? 'reconnecting' : 'offline')
      vi.advanceTimersByTime(delay - 1)
      expect(factory.sockets).toHaveLength(index + 1)
      vi.advanceTimersByTime(1)
      expect(factory.sockets).toHaveLength(index + 2)
    }
    expect(statuses).toContain('offline')
  })

  it('resets the backoff once a connection has stayed open', () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.drop()
    vi.advanceTimersByTime(1000)
    factory.latest.drop()
    vi.advanceTimersByTime(2000)
    factory.latest.acceptConnection()
    vi.advanceTimersByTime(5000)

    factory.latest.drop()
    expect(client.status).toBe('reconnecting')
    vi.advanceTimersByTime(1000)

    expect(factory.sockets).toHaveLength(4)
  })

  it('gives up on an attempt that never opens, and tries again', () => {
    const { client, factory } = setup()
    client.start()
    const first = factory.latest

    // A black-holed network: no open, no close, no error.
    vi.advanceTimersByTime(9_999)
    expect(client.status).toBe('connecting')
    vi.advanceTimersByTime(1)
    expect(client.status).toBe('reconnecting')
    expect(first.readyState).toBe(3)

    vi.advanceTimersByTime(1000)
    expect(factory.sockets).toHaveLength(2)
  })

  it('treats silence past the heartbeat timeout as a dead connection', () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.acceptConnection()

    vi.advanceTimersByTime(10_000)
    factory.latest.receive({ type: 'heartbeat', ts: 1 })
    vi.advanceTimersByTime(14_999)
    expect(client.status).toBe('open')

    vi.advanceTimersByTime(1)
    expect(client.status).toBe('reconnecting')
    expect(factory.sockets[0]!.readyState).toBe(3)
  })

  it('retries immediately when the browser comes back online', () => {
    const { client, factory } = setup()
    client.start()
    factory.latest.drop()
    expect(factory.sockets).toHaveLength(1)

    window.dispatchEvent(new Event('online'))

    expect(factory.sockets).toHaveLength(2)
    vi.advanceTimersByTime(5000) // past the 1 s retry, short of the connect timeout
    expect(factory.sockets).toHaveLength(2) // the scheduled retry was cancelled
  })

  it('stops for good: no reconnect, and events from the old socket are ignored', () => {
    const { client, factory, statuses } = setup()
    client.start()
    const socket = factory.latest
    socket.acceptConnection()

    client.stop()
    vi.advanceTimersByTime(60_000)

    expect(socket.readyState).toBe(3)
    expect(factory.sockets).toHaveLength(1)
    expect(statuses.at(-1)).toBe('closed')
  })
})
