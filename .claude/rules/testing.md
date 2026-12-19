---
paths:
  - '**/*.test.ts'
  - '**/*.test.tsx'
  - 'src/test/**'
  - 'e2e/**'
---

# Writing tests here

- Name a test after the behaviour a user or caller sees: "stars a stock, lists it under
  Watchlist, and remembers it", not "calls toggle".
- Query by role and accessible name. Reach for `data-testid` only for the mocked chart.
- In `src/app/app.test.tsx` the list and the routed page are both in the DOM (CSS hides one on
  small screens, and jsdom has no CSS). Scope queries with `findList()` or
  `within(screen.getByRole('main'))`.
- Never sleep. Use `findBy…`, `waitFor`, or fake timers.
- A fixture snapshot is taken at `SNAPSHOT_TS`. A tick only wins over a snapshot when its
  timestamp is later, which `app.pushPrices()` takes care of.
- Do not test the fake. If a test only proves that `FakeSocket` or `mockApi` works, delete it.
- A bug fix starts with a test that fails for the reason the bug happened.
