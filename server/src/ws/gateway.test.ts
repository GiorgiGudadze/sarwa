import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WebSocket } from 'ws'
import { type ServerMessage, serverMessageSchema, WS_PATH } from '../../../contract/index.ts'
import { type App, buildApp } from '../app.ts'

let app: App
let url: string
const sockets: WebSocket[] = []

/** A test client that queues incoming messages so assertions can await them in order. */
async function connect() {
  const socket = new WebSocket(url)
  sockets.push(socket)
  const queue: ServerMessage[] = []
  const waiters: ((message: ServerMessage) => void)[] = []

  socket.on('message', (raw) => {
    const message = serverMessageSchema.parse(JSON.parse(raw.toString()))
    const waiter = waiters.shift()
    if (waiter) waiter(message)
    else queue.push(message)
  })
  await new Promise((resolve, reject) => {
    socket.once('open', resolve)
    socket.once('error', reject)
  })

  return {
    send: (message: unknown) => socket.send(JSON.stringify(message)),
    sendRaw: (text: string) => socket.send(text),
    next(): Promise<ServerMessage> {
      const queued = queue.shift()
      if (queued) return Promise.resolve(queued)
      return new Promise((resolve) => waiters.push(resolve))
    },
    pending: () => queue.length,
  }
}

/** Lets in-flight socket frames arrive before asserting that nothing was sent. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

beforeEach(async () => {
  // A long tick interval keeps the feed quiet; tests drive it with feed.step().
  // `random: () => 0` makes every stock trade on every step.
  app = await buildApp({
    tickIntervalMs: 60_000,
    heartbeatIntervalMs: 60_000,
    random: () => 0,
  })
  await app.fastify.listen({ port: 0, host: '127.0.0.1' })
  const { port } = app.fastify.server.address() as AddressInfo
  url = `ws://127.0.0.1:${port}${WS_PATH}`
})

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate()
  await app.close()
})

describe('live price gateway', () => {
  it('answers a subscribe with an immediate snapshot', async () => {
    const client = await connect()
    client.send({ type: 'subscribe', symbols: ['AAPL', 'MSFT'] })

    const message = await client.next()
    expect(message.type).toBe('ticks')
    if (message.type !== 'ticks') return
    expect(message.ticks.map((tick) => tick.symbol)).toEqual(['AAPL', 'MSFT'])
  })

  it('pushes ticks only for subscribed symbols', async () => {
    const client = await connect()
    client.send({ type: 'subscribe', symbols: ['TSLA'] })
    await client.next() // snapshot

    app.feed.step()

    const message = await client.next()
    expect(message.type).toBe('ticks')
    if (message.type !== 'ticks') return
    expect(message.ticks.map((tick) => tick.symbol)).toEqual(['TSLA'])
  })

  it('stops pushing after unsubscribe', async () => {
    const client = await connect()
    client.send({ type: 'subscribe', symbols: ['TSLA'] })
    await client.next()
    client.send({ type: 'unsubscribe', symbols: ['TSLA'] })
    await settle()

    app.feed.step()
    await settle()

    expect(client.pending()).toBe(0)
  })

  it('keeps each connection to its own subscriptions', async () => {
    const first = await connect()
    const second = await connect()
    first.send({ type: 'subscribe', symbols: ['AAPL'] })
    second.send({ type: 'subscribe', symbols: ['NVDA'] })
    await first.next()
    await second.next()

    app.feed.step()

    const [a, b] = await Promise.all([first.next(), second.next()])
    expect(a.type === 'ticks' && a.ticks.map((tick) => tick.symbol)).toEqual(['AAPL'])
    expect(b.type === 'ticks' && b.ticks.map((tick) => tick.symbol)).toEqual(['NVDA'])
  })

  it('subscribes the known symbols and reports the unknown ones', async () => {
    const client = await connect()
    client.send({ type: 'subscribe', symbols: ['AAPL', 'NOPE'] })

    const snapshot = await client.next()
    expect(snapshot.type === 'ticks' && snapshot.ticks.map((tick) => tick.symbol)).toEqual(['AAPL'])
    const error = await client.next()
    expect(error).toMatchObject({ type: 'error', code: 'unknown_symbol' })
  })

  it('rejects malformed messages without dropping the connection', async () => {
    const client = await connect()

    client.sendRaw('not json')
    expect(await client.next()).toMatchObject({ type: 'error', code: 'invalid_json' })

    client.send({ type: 'subscribe', symbols: [] })
    expect(await client.next()).toMatchObject({ type: 'error', code: 'invalid_message' })

    client.send({ type: 'subscribe', symbols: ['AAPL'] })
    expect((await client.next()).type).toBe('ticks')
  })

  it('forgets a connection when it closes', async () => {
    await connect()
    expect(app.gateway.connectionCount).toBe(1)
    sockets[0]!.close()
    await settle()
    expect(app.gateway.connectionCount).toBe(0)
  })
})
