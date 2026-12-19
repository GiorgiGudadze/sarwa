# Sarwa: mini trading app

A stock list with live prices, a detail page with a chart across periods, and a watchlist.
React web app plus a small Node server that simulates a market. Everything is TypeScript.

## Commands

| Command            | What it does                                                         |
| ------------------ | -------------------------------------------------------------------- |
| `npm run dev`      | Server on :3001 and web app on :5173 (Vite proxies `/api` and `/ws`) |
| `npm run check`    | Format check, lint, typecheck, unit and integration tests            |
| `npm run test:e2e` | Playwright against the production build (builds and starts it)       |
| `npm run preview`  | Production build served by the real server on :3001                  |
| `npm run format`   | Prettier, write                                                      |

Run one test file with `npx vitest run path/to/file.test.ts`.

## Layout

```
contract/   zod schemas + types for REST and the socket. Imported by BOTH sides.
server/     market simulator, REST routes, WebSocket gateway
src/
  app/          providers, the route table, and the frame around every page (AppLayout)
  pages/        one component per route. Reads the URL and composes components.
  components/   everything that renders and knows about stocks: StockList, PriceChart, StockRow…
    ui/         the design system: Select, Popover, Skeleton, icons. Knows nothing about stocks.
  hooks/        React hooks: useStock, useStockPrice, useLivePrice, useChartSelection…
  stores/       state kept in the browser: watchlist, theme, list width
  api/          everything that talks to the server: HTTP client, query definitions, realtime/
  lib/          pure helpers with no React in them: format, filter, time-window, constants…
  styles/       tokens.css: every colour, for both themes
  test/         fake socket, in-memory API, fixtures, renderApp()
e2e/        Playwright specs
```

The web app is organised by what a file is, not by which screen uses it. A new hook goes in
`hooks/`, a new query in `api/`, a new pure function in `lib/` with its test beside it. A new
component goes in `components/`, whether it is a whole section (the stock list) or a small
piece (a row); if it would make sense in an app about something other than stocks, it goes
in `components/ui/` instead.

## Rules that keep this maintainable

These are enforced by lint where possible. Do not work around them.

1. **Imports point one way: `app` → `pages` → `components` → `hooks` → `stores` → `api` →
   `lib`.** A folder imports from itself and from the folders after it in that list,
   never from one before it. `components/ui` is stricter: it imports only from `lib`.
2. **A file in the same folder is `./name`; anything else is `@/folder/name`.** No `../`, and
   no `index.ts` that re-exports a folder: an import names the file the thing lives in.
3. **The wire format lives in `contract/` and nowhere else.** Change the schema first; both
   sides then fail typecheck until they agree. Never hand-write a type that mirrors a payload.
4. **Everything that crosses the network is parsed with its zod schema** (`getJson` on the
   client, `safeParse` in the gateway and the realtime client). No `as` casts on payloads.
5. **Server state goes through TanStack Query; live prices go through `PriceStore`.** Do not
   copy either into `useState` or a global store.
6. **Components read live prices with `useStockPrice` / `useLivePrice`.** Mounting the hook is
   what subscribes to the symbol; unmounting releases it. Never talk to the socket directly
   from a component. The one imperative reader is `PriceChart`, which draws ticks without a
   React render: it holds its own subscription with `useLiveSubscription` and reads
   `PriceStore`. A component never relies on another one being subscribed to its symbol.
7. **No raw colours in components.** Use the semantic tokens from `src/styles/tokens.css`
   (`bg-surface`, `text-muted`, `text-up`…). A new colour is a new token there, with a light
   and a dark value and a line in its `@theme` block.
8. **A value two files must agree on lives in `src/lib/constants.ts`** (time units, storage
   keys). A value only one file uses stays in that file. Never write a duration out by hand
   (`60_000`, `24 * 60 * 60 * 1000`): use `MINUTE_MS`, `DAY_MS`.
9. **The simulator is a pure function of (stock, time).** Do not add stored price state to the
   server: history and live ticks agree only because they come from the same function.

## Conventions

- TypeScript is strict, with `noUncheckedIndexedAccess` and `erasableSyntaxOnly` (no enums,
  no parameter properties). No `any`.
- Imports: `@/…` for `src`, `@contract` for the contract. Server and contract files import
  each other with relative paths and a `.ts` extension.
- One component per file, named exports. The one exception is `PriceChart`, a default export
  because it is loaded with `React.lazy`.
- Comments explain why, or what a reader could not guess. Public functions, hooks and
  non-obvious props get a doc comment.
- Money is formatted only through `src/lib/format.ts`.
- Anything remembered in the browser is a zustand `persist` store in `src/stores/` that
  validates what it reads back in `merge` (watchlist, theme, list width). No hand-written
  `localStorage` code. A store exports the hooks the app reads it through, as
  `stores/watchlist.ts` does.
- A function passed to `useSyncExternalStore` is stable (`useCallback` or module scope). A
  new one each render makes React re-subscribe on every render.
- Up and down are never signalled by colour alone: keep the sign.
- A control that opens a popup (select, menu, popover, dialog, tooltip) is a Radix primitive
  styled in `src/components/ui/`, like `Select`. Do not hand-roll focus trapping or positioning.
- Interactive elements are real `button`, `a`, `input` elements with an accessible name. The
  one exception is `ResizeHandle`, a focusable `role="separator"`, because HTML has no splitter
  element.
- Rows in the stock list respond to the list's width (`@container`), not the window's: the
  list can be resized.

## Testing

- Pure logic: unit test next to the file (`foo.ts` → `foo.test.ts`).
- Anything a user does: an integration test in `src/app/app.test.tsx` using `renderApp()` and
  `mockApi()`, querying by role and accessible name. Drive live prices with
  `app.pushPrices({ AAPL: 210 })`.
- Server: `buildApp()` with `fastify.inject()` for REST, a real `ws` client on port 0 for the
  socket. Pass `random: () => 0` so every stock trades on every `feed.step()`.
- The chart is canvas, which jsdom cannot draw. It is mocked in integration tests and
  exercised for real in `e2e/`.
- Time-dependent code takes `now` (and `random`) as a parameter. Do not call `Date.now()`
  deep inside logic you want to test.
- Test what happens as time passes and when one request is slow or fails, not only the moment
  after everything loaded. In `app.test.tsx`, `intercept()` holds or fails chosen requests and
  `vi.useFakeTimers({ shouldAdvanceTime: true })` moves the clock.

## Definition of done

- `npm run check` passes.
- A change to a user flow has an integration test, and `npm run test:e2e` still passes.
- A UI change has been looked at in a browser, in both themes and at phone width.
- README or this file is updated if a command, rule or decision changed.

## Gotchas

- Segmented controls are labels over visually hidden radios. In Playwright click the label
  text; `check()` on the radio fails because the value updates through the router.
- `lightweight-charts` needs strictly increasing times. `PriceChart` shifts times by one
  fixed local-time offset for that reason; do not convert per point.
- The 5Y range is 260 weeks, not 5×365 days: every range must be a whole number of steps.
- History `range` is `null` for a custom window. Name a window with `describeWindow()` and
  time precision with `precisionForSpan()`; never index a table by `history.range`.
- A chart window is live only when it ends `now` (`isLiveSelection`). A past window must not
  take ticks: the chart, the header change and the period high/low all check `live`.
- A live window is fetched again every step (`historyRefreshMs`). Ticks only extend the newest
  point; without the refetch the window's start never moves and "past 5 minutes" grows.
- While another range loads, `history.data` is still the previous range (placeholder data).
  Only the dimmed chart may show it. Anything that prints a figure under the range's name
  takes `served`, which is undefined until the range's own data arrives.
- `describeWindow()` needs the current time: "Today so far" is only that today.
- A page built from two requests handles each one failing. `useStock` can have a `summary`
  from the list and an `error` from the detail request at the same time.
- Ports 3001 and 5173 are the defaults. Override with `PORT` (server) and
  `API_TARGET=http://localhost:<port> npx vite --port <port>` (web).
