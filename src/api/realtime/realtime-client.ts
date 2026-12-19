import {
  type ClientMessage,
  MAX_SYMBOLS_PER_MESSAGE,
  serverMessageSchema,
  type Tick,
} from '@contract'

/**
 * - `connecting`: first attempt, nothing has worked yet
 * - `open`: connected and receiving
 * - `reconnecting`: lost the connection, retrying
 * - `offline`: retries keep failing, or the browser reports no network (still retrying)
 * - `closed`: not started, or stopped on purpose
 */
export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'offline' | 'closed'

/** The slice of the browser WebSocket this client uses; tests supply a fake. */
export interface SocketLike {
  readonly readyState: number
  send(data: string): void
  close(): void
  addEventListener(type: 'open' | 'close' | 'error', listener: () => void): void
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void
}

export interface RealtimeClientOptions {
  url: string
  createSocket?: (url: string) => SocketLike
  /** Reconnect delay grows from `baseMs`, doubling per failed attempt up to `maxMs`. */
  backoff?: { baseMs: number; maxMs: number }
  /** Silence longer than this means the connection is dead, whatever the socket claims. */
  heartbeatTimeoutMs?: number
  /** An attempt that has not opened after this long is abandoned and retried. */
  connectTimeoutMs?: number
  /**
   * How long a connection must stay open before earlier failures are forgotten.
   * Until then a drop counts as one more failed attempt, so a server that
   * accepts and then drops is backed off from like one that refuses.
   */
  stableAfterMs?: number
  random?: () => number
}

type TickListener = (ticks: readonly Tick[]) => void
type StatusListener = (status: ConnectionStatus) => void

const SOCKET_OPEN = 1
/** Failed attempts in a row before "reconnecting" is reported as "offline". */
const OFFLINE_AFTER_ATTEMPTS = 4

/**
 * The app's single connection to the live price socket.
 *
 * Callers say which symbols they need with `subscribe()`; the client
 * reference-counts those requests, so many components can ask for the same
 * symbol and the server hears about it once. Changes made in the same tick are
 * coalesced into one message. When the connection drops the client retries
 * with jittered exponential backoff and re-subscribes to everything still in
 * use, so callers never deal with connection state.
 */
export class RealtimeClient {
  readonly #url: string
  readonly #createSocket: (url: string) => SocketLike
  readonly #backoff: { baseMs: number; maxMs: number }
  readonly #heartbeatTimeoutMs: number
  readonly #connectTimeoutMs: number
  readonly #stableAfterMs: number
  readonly #random: () => number

  #socket: SocketLike | null = null
  #status: ConnectionStatus = 'closed'
  #started = false
  #failedAttempts = 0
  #retryTimer: ReturnType<typeof setTimeout> | undefined
  #watchdog: ReturnType<typeof setTimeout> | undefined
  #connectTimer: ReturnType<typeof setTimeout> | undefined
  #stableTimer: ReturnType<typeof setTimeout> | undefined

  readonly #refCounts = new Map<string, number>()
  readonly #pendingSubscribe = new Set<string>()
  readonly #pendingUnsubscribe = new Set<string>()
  #flushQueued = false

  readonly #tickListeners = new Set<TickListener>()
  readonly #statusListeners = new Set<StatusListener>()

  constructor(options: RealtimeClientOptions) {
    this.#url = options.url
    this.#createSocket = options.createSocket ?? ((url) => new WebSocket(url))
    this.#backoff = options.backoff ?? { baseMs: 500, maxMs: 10_000 }
    this.#heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? 15_000
    this.#connectTimeoutMs = options.connectTimeoutMs ?? 10_000
    this.#stableAfterMs = options.stableAfterMs ?? 5000
    this.#random = options.random ?? Math.random
  }

  get status(): ConnectionStatus {
    return this.#status
  }

  /** Symbols with at least one active subscription. */
  get activeSymbols(): string[] {
    return [...this.#refCounts.keys()]
  }

  start(): void {
    if (this.#started) return
    this.#started = true
    this.#failedAttempts = 0
    this.#setStatus('connecting')
    globalThis.addEventListener?.('online', this.#retryNow)
    globalThis.document?.addEventListener('visibilitychange', this.#onVisibilityChange)
    this.#connect()
  }

  stop(): void {
    if (!this.#started) return
    this.#started = false
    globalThis.removeEventListener?.('online', this.#retryNow)
    globalThis.document?.removeEventListener('visibilitychange', this.#onVisibilityChange)
    clearTimeout(this.#retryTimer)
    this.#clearSocketTimers()
    const socket = this.#socket
    this.#socket = null
    socket?.close()
    this.#setStatus('closed')
  }

  /**
   * Requests live ticks for `symbols` until the returned function is called.
   * Safe to call before the socket is open and at any time after.
   */
  subscribe(symbols: readonly string[]): () => void {
    for (const symbol of symbols) {
      const count = this.#refCounts.get(symbol) ?? 0
      this.#refCounts.set(symbol, count + 1)
      if (count === 0) {
        this.#pendingSubscribe.add(symbol)
        this.#pendingUnsubscribe.delete(symbol)
      }
    }
    this.#queueFlush()

    let active = true
    return () => {
      if (!active) return
      active = false
      for (const symbol of symbols) {
        const count = this.#refCounts.get(symbol) ?? 0
        if (count > 1) {
          this.#refCounts.set(symbol, count - 1)
        } else {
          this.#refCounts.delete(symbol)
          this.#pendingUnsubscribe.add(symbol)
          this.#pendingSubscribe.delete(symbol)
        }
      }
      this.#queueFlush()
    }
  }

  onTicks(listener: TickListener): () => void {
    this.#tickListeners.add(listener)
    return () => this.#tickListeners.delete(listener)
  }

  onStatus(listener: StatusListener): () => void {
    this.#statusListeners.add(listener)
    return () => this.#statusListeners.delete(listener)
  }

  #connect(): void {
    let socket: SocketLike
    try {
      socket = this.#createSocket(this.#url)
    } catch {
      this.#scheduleRetry()
      return
    }
    this.#socket = socket
    // Without this a network that swallows packets leaves the attempt to the
    // browser's own timeout, which can be minutes.
    clearTimeout(this.#connectTimer)
    this.#connectTimer = setTimeout(() => this.#abandon(socket), this.#connectTimeoutMs)

    // Every handler checks it still belongs to the current socket: a replaced
    // socket can keep firing events after we have moved on.
    socket.addEventListener('open', () => {
      if (socket !== this.#socket) return
      clearTimeout(this.#connectTimer)
      // Opening is not yet success: see `stableAfterMs`.
      this.#stableTimer = setTimeout(() => {
        this.#failedAttempts = 0
      }, this.#stableAfterMs)
      this.#setStatus('open')
      this.#pendingSubscribe.clear()
      this.#pendingUnsubscribe.clear()
      this.#sendSymbols('subscribe', this.#refCounts.keys())
      this.#armWatchdog()
    })
    socket.addEventListener('message', (event) => {
      if (socket !== this.#socket) return
      this.#armWatchdog()
      this.#handleMessage(event.data)
    })
    socket.addEventListener('close', () => this.#handleLost(socket))
    // An error is always followed by a close, which does the recovery.
    socket.addEventListener('error', () => {})
  }

  #handleMessage(data: unknown): void {
    if (typeof data !== 'string') return
    let payload: unknown
    try {
      payload = JSON.parse(data)
    } catch {
      return
    }
    const parsed = serverMessageSchema.safeParse(payload)
    if (!parsed.success) {
      console.warn('[realtime] ignoring a message that does not match the contract', payload)
      return
    }
    const message = parsed.data
    if (message.type === 'ticks') {
      for (const listener of this.#tickListeners) listener(message.ticks)
    } else if (message.type === 'error') {
      console.warn(`[realtime] server error ${message.code}: ${message.message}`)
    }
  }

  #handleLost(socket: SocketLike): void {
    if (socket !== this.#socket) return
    this.#socket = null
    this.#clearSocketTimers()
    if (this.#started) this.#scheduleRetry()
  }

  /** Recovers from a socket that will not report its own death, then closes it. */
  #abandon(socket: SocketLike): void {
    if (socket !== this.#socket) return
    this.#handleLost(socket)
    socket.close()
  }

  #clearSocketTimers(): void {
    clearTimeout(this.#watchdog)
    clearTimeout(this.#connectTimer)
    clearTimeout(this.#stableTimer)
  }

  #scheduleRetry(): void {
    this.#failedAttempts += 1
    const browserOffline = globalThis.navigator?.onLine === false
    this.#setStatus(
      browserOffline || this.#failedAttempts >= OFFLINE_AFTER_ATTEMPTS ? 'offline' : 'reconnecting',
    )
    const ceiling = Math.min(
      this.#backoff.maxMs,
      this.#backoff.baseMs * 2 ** (this.#failedAttempts - 1),
    )
    // Jitter between 50% and 100% of the ceiling, so clients that dropped
    // together do not all come back in the same instant.
    const delay = ceiling * (0.5 + this.#random() * 0.5)
    clearTimeout(this.#retryTimer)
    this.#retryTimer = setTimeout(() => this.#connect(), delay)
  }

  /** Skips the backoff wait: used when the browser tells us conditions just improved. */
  readonly #retryNow = (): void => {
    if (!this.#started || this.#socket !== null) return
    clearTimeout(this.#retryTimer)
    this.#connect()
  }

  readonly #onVisibilityChange = (): void => {
    if (globalThis.document?.visibilityState === 'visible') this.#retryNow()
  }

  #armWatchdog(): void {
    clearTimeout(this.#watchdog)
    const socket = this.#socket
    if (!socket) return
    // On a dead network the close event may never arrive, so recover now.
    this.#watchdog = setTimeout(() => this.#abandon(socket), this.#heartbeatTimeoutMs)
  }

  #queueFlush(): void {
    if (this.#flushQueued) return
    this.#flushQueued = true
    queueMicrotask(() => {
      this.#flushQueued = false
      const subscribe = [...this.#pendingSubscribe]
      const unsubscribe = [...this.#pendingUnsubscribe]
      this.#pendingSubscribe.clear()
      this.#pendingUnsubscribe.clear()
      // While disconnected there is nothing to send: opening the socket
      // subscribes to everything in use at that moment.
      this.#sendSymbols('unsubscribe', unsubscribe)
      this.#sendSymbols('subscribe', subscribe)
    })
  }

  #sendSymbols(type: ClientMessage['type'], symbols: Iterable<string>): void {
    const socket = this.#socket
    if (!socket || socket.readyState !== SOCKET_OPEN) return
    const all = [...symbols]
    for (let i = 0; i < all.length; i += MAX_SYMBOLS_PER_MESSAGE) {
      const message: ClientMessage = { type, symbols: all.slice(i, i + MAX_SYMBOLS_PER_MESSAGE) }
      socket.send(JSON.stringify(message))
    }
  }

  #setStatus(status: ConnectionStatus): void {
    if (status === this.#status) return
    this.#status = status
    for (const listener of this.#statusListeners) listener(status)
  }
}
