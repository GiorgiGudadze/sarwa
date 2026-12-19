---
name: add-feature
description: Add a new user-facing feature to the web app (for example a portfolio, price alerts or an order ticket), putting each part in the folder for its kind. Use when the work introduces a new capability, not when changing an existing one.
---

# Add a feature

The web app is organised by what a file is, not by feature. A feature is therefore a handful
of files in different folders. Build them bottom-up, in this order, so that each one only
imports things that already exist and the one-way import rule in `CLAUDE.md` holds by itself.

## 1. Decide where the data comes from

- **New data from the server:** add its schema to `contract/` first, then the route or socket
  message on the server (for the socket, use the `add-socket-message` skill). Do not start on
  the UI until the contract typechecks on both sides.
- **Client-only state that must persist:** a store in `src/stores/`, like
  `src/stores/watchlist.ts`. Sanitise whatever comes out of storage, and export the hooks
  the app reads it through from the same file.
- **Existing data:** use the hook that already serves it (`useStockList`, `useStock`,
  `useStockPrice`).

## 2. Add the parts, bottom-up

| Part                         | Goes in              | Copy the shape of                   |
| ---------------------------- | -------------------- | ----------------------------------- |
| Pure logic                   | `src/lib/`           | `filter.ts` and `filter.test.ts`    |
| Query keys and query options | `src/api/`           | `stocks.ts`                         |
| Saved client state           | `src/stores/`        | `watchlist.ts`                      |
| A hook over a query or store | `src/hooks/`         | `useStock.ts`                       |
| A generic control            | `src/components/ui/` | `Select.tsx`                        |
| A section, or a piece of one | `src/components/`    | `StockList.tsx`, `StockRow.tsx`     |
| A new screen                 | `src/pages/`         | `StockDetailPage.tsx`, plus a route |

- Query keys hang off one root so everything can be invalidated in one call: add to
  `stockKeys` in `src/api/stocks.ts`, or make a root like it for an unrelated resource.
- Fetch with `getJson(path, schema, signal)`. Always pass the `signal`.
- Put logic in `lib/` as pure functions and keep components thin.
- Name files so the feature can be found by search (`alerts.ts`, `useAlerts.ts`,
  `AlertList.tsx`): there is no feature folder to open.

## 3. Wire it in

- A new page: add a route in `src/app/routes.tsx`.
- A piece of an existing page: render the component from that page.

## 4. Handle every state

Each data-driven view needs all four, using the primitives in `src/components/ui/`:

- loading: `Skeleton` in the shape of the content
- empty: `StatusMessage` saying what to do next
- error: `StatusMessage tone="error"` with a `RetryButton`
- success

## 5. Test it

- Unit tests for everything in `lib/` and for the store.
- An integration test in `src/app/app.test.tsx` for each thing a user can do. Extend
  `src/test/mock-api.ts` and `src/test/fixtures.ts` if the feature has new endpoints.
- If it is a core flow, one scenario in `e2e/trading.spec.ts`.

## 6. Finish

Run `npm run check`, then use the `verify-change` skill to look at it in a browser. Add a line
to the README's feature list if users will notice it.
