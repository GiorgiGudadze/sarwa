---
paths:
  - 'contract/realtime.ts'
  - 'server/src/ws/**'
  - 'server/src/market/feed.ts'
  - 'src/api/realtime/**'
  - 'src/hooks/useRealtime.ts'
  - 'src/hooks/useLivePrice.ts'
  - 'src/hooks/useConnectionStatus.ts'
---

# Working on the live price channel

The protocol is small on purpose. Before changing it, read `contract/realtime.ts`.

- **Subscriptions are additive and idempotent.** Subscribing twice is harmless; so is
  unsubscribing from something never subscribed.
- **A subscribe is answered with a snapshot.** That is what makes a reconnect, or a row
  scrolling back into view, correct without any special casing on the client.
- **Prices are last-value-wins.** A dropped or skipped tick is fine because the next one
  replaces it. That is why the gateway may skip a slow client and the store drops
  out-of-order ticks. Do not send deltas or anything that must not be lost over this channel.
- **`RealtimeClient` has no React in it and `PriceStore` has no socket in it.** Keep it that
  way: both are tested without a DOM. They live in `src/api/realtime/`; the React side is three
  hooks in `src/hooks/` (`useRealtime`, `useLivePrice`, `useConnectionStatus`).
- **Every socket event handler checks it still belongs to the current socket.** A replaced
  socket keeps firing events.
- **Opening is not success; staying open is.** Failed attempts are forgotten only after a
  connection has stayed open for `stableAfterMs`, so a server that accepts and then drops is
  backed off from. An attempt that has not opened after `connectTimeoutMs` is abandoned.
- **Reconnect behaviour is covered by tests with fake timers** in `realtime-client.test.ts`.
  Any change to backoff, heartbeat or status reporting needs a test there.
