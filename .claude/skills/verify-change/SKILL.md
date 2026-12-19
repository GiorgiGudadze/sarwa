---
name: verify-change
description: Check that a change to this app really works by running it and looking at it, beyond the unit tests. Use before reporting any UI, realtime or server change as done.
---

# Verify a change for real

Passing tests are necessary, not sufficient: jsdom has no layout, no CSS and no canvas, so a
broken chart or an overflowing row passes every unit test.

## 1. Static checks

```
npm run check
```

## 2. End to end

```
npm run test:e2e
```

This builds the app and runs Playwright against the production server on desktop and phone
viewports.

## 3. Look at it

Start the app (`npm run dev`, or on other ports if the defaults are taken:
`PORT=3101 npx tsx server/src/index.ts` and
`API_TARGET=http://localhost:3101 npx vite --port 5183`).

Drive it with a short Playwright script and read the screenshots. For a UI change, capture at
least:

- the changed view at 1440×900 in dark and in light (`colorScheme` context option)
- the same view at 390×844
- every state the change touches: loading, empty, error

Collect `console` errors and `pageerror` events in the script and treat any as a failure.
React reports invalid HTML nesting and missing keys there, and nowhere else.

## 4. For anything touching the socket

With the app open on a stock page, stop the server process and check that:

- the header indicator leaves "Live" within a couple of seconds
- prices dim rather than disappear
- after the server restarts, the indicator returns to "Live" and prices move again without
  a reload

## 5. Let time pass, and break one request at a time

The first review of this app found bugs that every check above had passed, because each of
them looked only at the moment after everything had loaded. For a change to anything that
fetches:

- Leave the view open for a few refresh intervals and compare what it says with what it
  shows. A chart labelled "past 5 minutes" must still cover five minutes two minutes later.
- Delay one response (`page.route()` with a timeout) and read the page while it is pending.
  No figure from the previous view may sit under the new view's label.
- Fail one request while the others succeed (`route.fulfill({ status: 500 })`). The page
  must say what is missing and offer a retry, not show a skeleton forever.

## 6. Report

Say what was run and what was seen. If a step was skipped, say so and why.
