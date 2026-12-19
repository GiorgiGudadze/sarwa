---
name: add-socket-message
description: Add or change a message on the live WebSocket channel between the server and the web app (for example order book updates, trade prints or a market status message). Use for any change to contract/realtime.ts.
---

# Add a socket message

The channel has three parts that must change together. Work through them in this order so the
type checker tells you what is left.

## 1. Contract: `contract/realtime.ts`

- Add a member to `clientMessageSchema` (client → server) or `serverMessageSchema`
  (server → client). Both are discriminated unions on `type`.
- Bound every array and string (`.max(...)`), as `MAX_SYMBOLS_PER_MESSAGE` does. The server
  parses untrusted input with this schema.
- Write a doc comment saying when the message is sent and what the receiver should do.
- Ask whether it is safe to lose. The channel is last-value-wins today. If the new message
  must not be dropped, it needs a sequence number and a way to re-request, and that is a
  design discussion, not a quick change.

Run `npm run typecheck`. It should now fail in the places that need handling.

## 2. Server: `server/src/ws/gateway.ts`

- Client → server: handle it in `handleMessage` after `safeParse`. Reply with a
  `{ type: 'error', code, message }` for anything the client got wrong; never close the socket
  for a bad message.
- Server → client: send it with `send(connection, message)`, which type-checks the payload.
  Fan-out belongs in the `feed.onTicks` listener or a similar single place, not scattered.
- If it needs new market data, add it to `server/src/market/` as a pure function of time.

Add tests to `server/src/ws/gateway.test.ts` using the `connect()` helper.

## 3. Client: `src/api/realtime/` and `src/hooks/`

- Server → client: handle the new `type` in `RealtimeClient.#handleMessage` and expose it the
  way ticks are exposed: a listener registration on the client, feeding a store with
  per-key subscriptions. Components then read it through a hook in `src/hooks/`, written like
  `useLivePrice.ts`.
- Client → server: add a method on `RealtimeClient`. If it describes desired state (like
  subscriptions), it must be re-sent in the `open` handler so it survives a reconnect.

Add tests to `realtime-client.test.ts` with `FakeSocket`, including the reconnect case.

## 4. Finish

- `npm run check` and `npm run test:e2e`.
- Update the protocol section of the README.
