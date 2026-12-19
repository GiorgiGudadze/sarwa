# Sarwa: a mini trading app

A stock list with live prices, a detail page with a chart across periods, and a watchlist.
The web app is React and TypeScript; the prices come from a small Node server over REST and a
WebSocket.

![A stock's detail page: live price, 1D chart and statistics](docs/screenshots/detail-dark.png)

## Run it

Requires Node 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173 (if that port is taken, Vite picks the next one and prints it).
The server runs on port 3001 and Vite proxies `/api` and `/ws` to it.

To run the production build from a single server instead:

```bash
npm run preview   # builds, then serves everything on http://localhost:3001
```

## What it does

- **Stock list.** Forty stocks with name, live price, day change and a 24-hour sparkline.
  Search by symbol or company, sort by symbol or by biggest move. On wide screens, drag the
  list's edge (or focus it and use the arrow keys) to make it wider or narrower; the width is
  remembered, and a double-click resets it.
- **Stock detail.** Live price, change over the selected period, and a chart for 1D, 1W, 1M,
  3M, 1Y and 5Y. The chart's last point follows the live price. Hover or drag across the
  chart to read any past point. The period is in the URL, so a view can be linked.
- **Custom time range.** Beside the presets, a picker with quick ranges (last 5 minutes to
  last 5 years, today, yesterday) and From / To fields that take `now`, `15m ago` or a date,
  with the exact time shown under each. Buttons move the window earlier or later and zoom
  out. A window that ends now stays live and keeps moving ("last 5 minutes" is fetched again
  as time passes, so it stays five minutes); one in the past is a fixed snapshot. The range
  is in the URL too (`?from=now-15m&to=now`).
- **Zoom on the chart.** With a mouse or pen, drag across the chart to zoom into that span
  (the band names its ends; Escape cancels), and double-click to zoom out. Each zoom is a
  history entry, so Back undoes it. On touch a drag still scrubs prices.
- **Watchlist.** Star a stock from the list or its page. The watchlist is a filter on the
  list, is saved in the browser, and stays in sync across tabs.
- **Connection awareness.** A header indicator shows whether prices are live. If the
  connection drops, prices dim, the app reconnects on its own, and it refetches what it missed.
- **Honest loading and failure states.** While another period loads, the chart shows the old
  one dimmed and the figures wait, so no number sits under the wrong label. If one request
  fails, the part of the page it feeds says so and offers a retry; the rest stays usable.
- Light and dark themes, phone and desktop layouts, and keyboard-accessible controls with
  semantic markup.

Prices are simulated. The tickers are familiar ones so the UI reads naturally, but nothing
here is market data.

|                    Light theme                    |                 Phone                 |
| :-----------------------------------------------: | :-----------------------------------: |
| ![Light theme](docs/screenshots/detail-light.png) | ![](docs/screenshots/mobile-list.png) |

![The custom time range picker, open](docs/screenshots/time-range.png)

## Beyond the brief

The brief asks for the list, the detail page with periods, and the watchlist. Three things
here go past it. Each was added after using the first version, and each is a place a
reviewer could reasonably ask "why is this here?", so:

- **Resizable list.** Company names truncate at a fixed width, and how much room the list
  deserves depends on the screen. It is one small component (`ResizeHandle`, a WAI-ARIA
  window splitter with keyboard support) and a pure clamp helper.
- **Custom time range.** Presets answer "how has it done this year"; they cannot answer
  "what happened on Tuesday afternoon". The quick ranges and the From / To fields can. The
  typed syntax (`15m ago`, `now-15m`) is borrowed from monitoring dashboards, which is not
  where a consumer trading app would normally look. In a product I would test whether anyone
  uses the typed fields before keeping them; the quick ranges and the zoom would stay.
- **Drag to zoom.** The direct way to ask the same question: drag over the part of the
  chart you mean.

This is the largest unrequested part of the code (the picker, its parsing and the zoom are
roughly a quarter of the web app), and it is where the first review found the most bugs.
Those are fixed and covered by tests (see [docs/ai-workflow.md](docs/ai-workflow.md)), but
the cost is real: every extra way to choose a window is another way for a label and its data
to disagree.

Two more extras were built and then removed after that review: an eye icon for the
watchlist (the brief says star, and an eye reads as show/hide) and a suggestions popup
under the search box (it duplicated the list it was filtering).

## Scripts

| Command            | What it does                                               |
| ------------------ | ---------------------------------------------------------- |
| `npm run dev`      | Server and web app with reload                             |
| `npm run check`    | Format check, lint, typecheck, unit and integration tests  |
| `npm run test`     | Unit and integration tests (Vitest)                        |
| `npm run test:e2e` | Playwright against the production build, desktop and phone |
| `npm run build`    | Production build of the web app into `dist/`               |
| `npm run start`    | Production server: API, socket and the built web app       |
| `npm run preview`  | `build`, then `start`                                      |
| `npm run format`   | Format with Prettier                                       |

The first `test:e2e` run needs a browser: `npx playwright install chromium`.

Server settings, all optional environment variables:

| Variable           | Default | Purpose                                                         |
| ------------------ | ------- | --------------------------------------------------------------- |
| `PORT`             | 3001    | Server port                                                     |
| `TICK_INTERVAL_MS` | 250     | How often the feed emits price changes                          |
| `SIM_LATENCY_MS`   | 0       | Delay added to REST responses, to see loading states            |
| `API_TARGET`       |         | Where Vite proxies to, if the server is not on `localhost:3001` |

## Architecture

```
┌──────────────────────── web app (src/) ────────────────────────┐
│  app/         providers, route table, frame around every page  │
│  pages/       one per route; composes components               │
│  components/  stock list, chart, rows… ui/ is the generic kit  │
│  hooks/       useStock, useStockPrice, useLivePrice…           │
│  stores/      watchlist, theme, list width (kept in browser)   │
│  api/         HTTP client, queries · realtime (socket, prices) │
│  lib/         pure helpers: format, filter, time windows       │
└─────────────────┬────────────────┬─────────────────────────────┘
                  │ REST           │ WebSocket
            contract/  (zod schemas, imported by both sides)
                  │                │
┌─────────────────┼────────────────┼──────── server/ ────────────┐
│           http routes        ws gateway ◄── market feed        │
│                  └──────┬─────────┘              │             │
│                    price function  ◄─────────────┘             │
└────────────────────────────────────────────────────────────────┘
```

Inside the web app a file's folder says what it is, and imports point one way, top to bottom
in the list above: a folder imports from the ones below it and never from one above.
`components/ui` imports only from `lib`, and only `api/` talks to the server. Lint enforces
all of it, so the structure does not depend on reviewers catching violations.

**Why by kind and not by feature.** At about sixty files, "where do hooks live" has one
answer and nothing is more than two folders deep. The cost is that one capability is spread
over several folders: the watchlist is a store, a button and a filter in the list. That cost
grows with the number of screens. The next step would be a folder per domain inside the
busiest kinds (`components/portfolio/`, `api/orders.ts`), under the same one-way rule.

There is no separate `widgets/` layer for whole sections of a page. It was tried and
dropped: with seven of them, deciding whether something was a section or a piece cost a
judgement call per file and protected against nothing lint does not already catch.

## Decisions and trade-offs

**A real server, not an in-browser mock.** The interesting frontend problems in a trading UI
are about the connection: reconnecting, re-subscribing, stale data, gaps. A real socket makes
those testable by killing the server. The cost is a second process, which `npm run dev` hides.

**Prices are a pure function of (stock, time).** The simulator has no stored state: a price
is fractal noise evaluated at a timestamp (`server/src/market/pricing.ts`). History is that
function sampled over a range; a live tick is the same function sampled now. So the chart's
last point always equals the live price, a restart leaves no gap or jump, and tests are
deterministic. A stateful random walk would look the same but would need persistence to get
any of that.

**One contract for both sides.** `contract/` holds zod schemas for every REST payload and
socket message. Both sides import it, so a breaking change fails typecheck on both, and both
sides parse what they receive. The client never trusts the shape of a response.

**Two kinds of state, two tools.** Request/response data (list, detail, history) is in
TanStack Query. Live prices are in a small external store with per-symbol subscriptions, read
through `useSyncExternalStore`. A tick for AAPL re-renders the components showing AAPL and
nothing else; it does not pass through React context or the query cache. The chart skips React
entirely and updates its last point straight from the store, under its own subscription.

**Ticks extend a chart; a refetch moves it.** A live tick only overwrites or appends the
newest point. The start of a window that ends now has to move too, so a live chart fetches
its history again once per step (at most every 10 seconds). That is cheap here because any
window is a pure function of time. With a real data source I would push completed bars over
the socket instead.

**The socket only carries what is on screen.** Mounting `useStockPrice(stock)` subscribes to
that symbol and unmounting releases it. The realtime client reference-counts these requests
and coalesces a tick's worth into one message. List rows subscribe only while visible. Nothing
else in the app knows a socket exists.

**Subscribe is answered with a snapshot.** This one rule makes first load, reconnect, and a
row scrolling back into view all correct without special cases.

**Prices are last-value-wins.** A dropped tick does not matter because the next one replaces
it. That is why the server may skip a client whose buffer is backing up, and the store may
drop a tick that arrives out of order. After a reconnect the app refetches REST data to fill
what the chart missed.

**Reconnection is the client's job, and it is explicit about state.** Exponential backoff
with jitter, an immediate retry when the browser comes back online or the tab becomes
visible, a timeout on attempts that never open, and a heartbeat watchdog for connections
that die silently. A connection counts as recovered only after it has stayed open for a few
seconds, so a server that accepts and then drops is backed off from like one that refuses.
While disconnected, prices dim instead of disappearing: a stale price labelled as stale is
more useful than none.

**The list sorts on the fetched snapshot, not on live ticks.** Rows that reorder under the
pointer every second are unusable. The order catches up when the list refetches each minute.

**The watchlist is local.** It is in `localStorage` behind three hooks in
`src/stores/watchlist.ts`. With accounts it would move to the server, and only that file
would change. Everything remembered in the browser (watchlist, theme, list width) is saved the same
way: a small persisted store that validates what it reads back.

**The simulated market never closes.** Real exchanges have sessions; this one trades around
the clock so there is always something moving when you open it. "Day change" is therefore a
rolling 24 hours, measured from the first point of the 1D chart. The list refetches every
minute and the 1D chart every five, so between refreshes the two can differ by the price
movement of a few minutes a day ago; they agree again at each refresh.

**Charting library.** `lightweight-charts` is built for financial time series, draws on
canvas, and is loaded lazily so it stays out of the initial bundle. Its licence asks for
attribution, which is the small logo on the chart.

**Hand-made controls, a headless library for popups.** Simple controls are native elements
styled with Tailwind (`src/components/ui/`): the segmented control is radios, the stars are
buttons. Popups are different: keyboard navigation, type-to-select, focus return, dismissal
and edge-aware positioning are easy to get subtly wrong. The sort dropdown therefore uses
Radix Select, unstyled, with the app's look on top (`src/components/ui/Select.tsx`). It costs about
33 kB gzipped, mostly positioning and focus handling that a future menu, popover or dialog
from Radix would share.

**Custom windows are resolved by the client, served by the server.** The URL keeps a window as
written (`now-15m`), so a link stays relative. The client turns it into instants when it
fetches; the server picks a round step so any window has 200–600 points, and serves a `to`
past its own clock up to now, so a client's clock running a little ahead does no harm. Because
prices are a function of time, any window costs the same and agrees with live ticks. Whether
the chart follows live prices is the client's call: it does when the window ends `now`.

## The socket protocol

One connection at `/ws`, JSON messages, defined in `contract/realtime.ts`.

| Direction       | Message                                           | Meaning                                    |
| --------------- | ------------------------------------------------- | ------------------------------------------ |
| client → server | `{ type: "subscribe", symbols: [...] }`           | Start ticks; answered with a snapshot      |
| client → server | `{ type: "unsubscribe", symbols: [...] }`         | Stop ticks                                 |
| server → client | `{ type: "ticks", ticks: [{symbol, price, ts}] }` | Every change since the last flush, batched |
| server → client | `{ type: "heartbeat", ts }`                       | Sent every 5 s; silence means a dead link  |
| server → client | `{ type: "error", code, message }`                | The client sent something invalid          |

REST, defined in `contract/stocks.ts`:

| Endpoint                                  | Returns                                                 |
| ----------------------------------------- | ------------------------------------------------------- |
| `GET /api/stocks`                         | Every stock with price, reference, sparkline            |
| `GET /api/stocks/:symbol`                 | One stock plus market cap and 52-week range             |
| `GET /api/stocks/:symbol/history?range`   | Points for `1D`, `1W`, `1M`, `3M`, `1Y`, `5Y`           |
| `GET /api/stocks/:symbol/history?from&to` | Points for any window, epoch ms, 1 min to 10 years back |

Errors are `{ error: { code, message } }` with a matching status.

## Testing

- **Unit** (Vitest): the price function, history, feed, HTTP client, realtime client
  (reconnect, backoff, heartbeat and reference counting with fake timers), price store,
  watchlist store, filters and formatters.
- **Server integration**: REST through `fastify.inject()`, the gateway through a real
  WebSocket client on an ephemeral port.
- **App integration**: the whole app rendered against an in-memory API and a fake socket,
  driven the way a user would (`src/app/app.test.tsx`).
- **End to end** (Playwright): the main flows against the production build on desktop and
  phone viewports, including live updates and the real chart.

## AI setup

This was built with Claude Code, and the setup is committed so the next change can be made
the same way:

- [`CLAUDE.md`](CLAUDE.md): the project's rules, conventions and definition of done.
- [`.claude/rules/`](.claude/rules): extra guidance that applies only to tests or to the
  realtime code.
- [`.claude/skills/`](.claude/skills): repeatable procedures for adding a feature, adding a
  socket message, and verifying a change in a browser.
- [`.claude/settings.json`](.claude/settings.json): allowed commands, and a hook that lints
  and typechecks after every edit so mistakes surface immediately.
- [`docs/ai-workflow.md`](docs/ai-workflow.md): how the work went: what I asked for and
  decided, what was reversed, what the checks caught, and what they missed until a review.

## What I would do next

- **Scale the list.** Forty rows need no virtualisation. For thousands: paginate and search
  on the server, and virtualise the rows. Subscriptions already follow what is mounted, so
  the data layer would not change.
- **Accounts and a server-side watchlist**, then portfolio and orders as new pages.
- **Richer market data**: candlesticks and volume, real sessions with pre- and post-market,
  and a sequence number on ticks so the client can detect and request a gap instead of
  refetching.
- **Observability**: error reporting, and metrics on reconnects and message lag.
- **Trim the bundle.** A first visit downloads about 185 kB of JavaScript gzipped: React and
  the router 99 kB, other libraries 69 kB (zod and Radix are most of it), the app 17 kB. The
  chart (57 kB) loads with the first stock page. Libraries are in their own cached files.
  The next cuts would be zod's smaller build on the client and loading Radix on first open.
- **Split into workspaces** (`web`, `server`, `contract`) once more than one team touches it.

## Known limits

- The chart converts times with one time-zone offset per series, so across a daylight-saving
  change the earlier labels are an hour off.
- A live chart's window is accurate to one refresh: one step of the chart, and never less
  than 10 seconds. "Last 5 minutes" can cover up to 5 minutes 10 seconds.
- In the first minute after midnight, "Today so far" is shorter than the smallest window the
  server serves, and the chart says so instead of drawing it.
- The watchlist is per browser.
