import type { ServerMessage } from '@contract'
import type { SocketLike } from '@/api/realtime/realtime-client'

type Handler = (event: { data: unknown }) => void

/** A hand-driven stand-in for the browser WebSocket. */
export class FakeSocket implements SocketLike {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 3

  readyState = FakeSocket.CONNECTING
  readonly url: string
  /** Every message the client sent, already parsed. */
  readonly sent: unknown[] = []
  readonly #handlers = new Map<string, Handler[]>()

  constructor(url: string) {
    this.url = url
  }

  addEventListener(type: string, listener: Handler | (() => void)): void {
    const handlers = this.#handlers.get(type) ?? []
    handlers.push(listener as Handler)
    this.#handlers.set(type, handlers)
  }

  send(data: string): void {
    this.sent.push(JSON.parse(data))
  }

  close(): void {
    if (this.readyState === FakeSocket.CLOSED) return
    this.readyState = FakeSocket.CLOSED
    this.#emit('close')
  }

  /** The server accepts the connection. */
  acceptConnection(): void {
    this.readyState = FakeSocket.OPEN
    this.#emit('open')
  }

  /** The server pushes a message. */
  receive(message: ServerMessage): void {
    this.#emit('message', { data: JSON.stringify(message) })
  }

  receiveRaw(data: unknown): void {
    this.#emit('message', { data })
  }

  /** The connection drops. */
  drop(): void {
    this.close()
  }

  #emit(type: string, event: { data: unknown } = { data: undefined }): void {
    for (const handler of this.#handlers.get(type) ?? []) handler(event)
  }
}

/** A socket factory that records every socket it creates. */
export function createSocketFactory() {
  const sockets: FakeSocket[] = []
  return {
    sockets,
    createSocket: (url: string) => {
      const socket = new FakeSocket(url)
      sockets.push(socket)
      return socket
    },
    /** The most recently created socket. */
    get latest(): FakeSocket {
      const socket = sockets.at(-1)
      if (!socket) throw new Error('No socket has been created yet')
      return socket
    },
  }
}
