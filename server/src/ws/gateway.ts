import type { Server } from 'node:http'
import { type RawData, type WebSocket, WebSocketServer } from 'ws'
import {
  clientMessageSchema,
  type ServerMessage,
  type Tick,
  WS_PATH,
} from '../../../contract/index.ts'
import type { MarketFeed } from '../market/feed.ts'

export interface GatewayOptions {
  server: Server
  feed: MarketFeed
  heartbeatIntervalMs: number
  now?: () => number
}

export interface Gateway {
  readonly connectionCount: number
  close(): Promise<void>
}

interface Connection {
  socket: WebSocket
  subscriptions: Set<string>
  /** Cleared on each heartbeat and set again by the pong; false twice in a row means dead. */
  alive: boolean
}

/** A client this far behind is skipped until it catches up; the next tick supersedes anyway. */
const MAX_BUFFERED_BYTES = 256 * 1024
const MAX_MESSAGE_BYTES = 16 * 1024

/**
 * The live price channel.
 *
 * Each connection holds a set of subscribed symbols. Ticks from the feed are
 * fanned out as one batched message per connection, filtered to what that
 * connection asked for.
 */
export function attachGateway(options: GatewayOptions): Gateway {
  const { server, feed, heartbeatIntervalMs } = options
  const now = options.now ?? Date.now
  const connections = new Set<Connection>()
  const wss = new WebSocketServer({ server, path: WS_PATH, maxPayload: MAX_MESSAGE_BYTES })

  function send(connection: Connection, message: ServerMessage): void {
    const { socket } = connection
    if (socket.readyState !== socket.OPEN) return
    socket.send(JSON.stringify(message))
  }

  function handleMessage(connection: Connection, raw: RawData): void {
    let payload: unknown
    try {
      payload = JSON.parse(raw.toString())
    } catch {
      send(connection, {
        type: 'error',
        code: 'invalid_json',
        message: 'Message is not valid JSON',
      })
      return
    }

    const parsed = clientMessageSchema.safeParse(payload)
    if (!parsed.success) {
      send(connection, {
        type: 'error',
        code: 'invalid_message',
        message: 'Message does not match the protocol',
      })
      return
    }

    const message = parsed.data
    if (message.type === 'unsubscribe') {
      for (const symbol of message.symbols) connection.subscriptions.delete(symbol)
      return
    }

    const known = message.symbols.filter((symbol) => feed.has(symbol))
    const unknown = message.symbols.filter((symbol) => !feed.has(symbol))
    for (const symbol of known) connection.subscriptions.add(symbol)
    if (known.length > 0) send(connection, { type: 'ticks', ticks: feed.snapshot(known) })
    if (unknown.length > 0) {
      send(connection, {
        type: 'error',
        code: 'unknown_symbol',
        message: `Unknown symbols: ${unknown.join(', ')}`,
      })
    }
  }

  wss.on('connection', (socket) => {
    const connection: Connection = { socket, subscriptions: new Set(), alive: true }
    connections.add(connection)
    socket.on('message', (raw) => handleMessage(connection, raw))
    socket.on('pong', () => {
      connection.alive = true
    })
    socket.on('close', () => connections.delete(connection))
    socket.on('error', () => socket.terminate())
  })

  const stopFeed = feed.onTicks((ticks: readonly Tick[]) => {
    for (const connection of connections) {
      if (connection.subscriptions.size === 0) continue
      if (connection.socket.bufferedAmount > MAX_BUFFERED_BYTES) continue
      const relevant = ticks.filter((tick) => connection.subscriptions.has(tick.symbol))
      if (relevant.length > 0) send(connection, { type: 'ticks', ticks: relevant })
    }
  })

  const heartbeat = setInterval(() => {
    for (const connection of connections) {
      if (!connection.alive) {
        connection.socket.terminate()
        continue
      }
      connection.alive = false
      connection.socket.ping()
      send(connection, { type: 'heartbeat', ts: now() })
    }
  }, heartbeatIntervalMs)
  heartbeat.unref?.()

  return {
    get connectionCount() {
      return connections.size
    },
    close() {
      clearInterval(heartbeat)
      stopFeed()
      for (const connection of connections) connection.socket.terminate()
      return new Promise((resolve) => wss.close(() => resolve()))
    },
  }
}
