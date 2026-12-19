# How this was built with AI

The brief asks to see how the AI was used, not only what came out. This is an account of
that, including the parts that do not flatter the process. The tool was Claude Code; its
configuration is in [`CLAUDE.md`](../CLAUDE.md) and [`.claude/`](../.claude).

The short version: the first build was the agent carrying out a plan I had approved, with
almost no input from me while it ran. My steering was in the plan, in a run of follow-up
requests made while using the app, and in deciding what to do with a review that found bugs
both of us had missed.

## What happened, in order

All on one day, in one session.

| When  | What I asked                                                      | What came of it                                                                                                             |
| ----- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 11:26 | The brief, plus: give me a plan first, to approve or push back on | A plan: stack with reasons, socket protocol, folders, build order, four open questions                                      |
| 11:34 | "where brief says end to end?"                                    | The agent conceded the brief does not require a backend and that it was its recommendation                                  |
| 11:40 | "OK do it your way also build backend"                            | The first build, about an hour, without further input from me                                                               |
| 16:17 | Make the list resizable by dragging                               | `ResizeHandle`; a chart bug found on the way                                                                                |
| 16:29 | Are we using a component library? Then: a real dropdown for sort  | Radix Select, styled: the first component-library dependency                                                                |
| 16:43 | A time range picker, from a screenshot of one in another product  | The agent proposed a plan, I approved it, then the picker                                                                   |
| 17:30 | Drag across the chart to select an area                           | Drag to zoom, double-click to zoom out                                                                                      |
| 17:38 | Are we virtualising the list? Which chart library is this?        | Answers only. Forty rows need no virtualisation; nothing changed                                                            |
| 17:54 | Different scrollbars; a different watchlist icon                  | Themed scrollbars; an eye in place of the star                                                                              |
| 18:04 | Search should show options under the box                          | A suggestions popup with recent searches                                                                                    |
| 19:15 | A review of the repository, pasted in as written                  | Three decisions from me, then the fixes below                                                                               |
| 19:48 | Is the architecture too complicated? Then: folders by kind        | `src/` regrouped from feature slices into pages, widgets, components, hooks, api, lib                                       |
| 20:10 | Should widgets and components be one folder?                      | Yes: `widgets/` merged into `components/`                                                                                   |
| 20:25 | A constants file and colour tokens                                | Tokens moved to `styles/tokens.css` (they already existed); `lib/constants.ts` for shared values only                       |
| 20:35 | Debounce, abort signals?                                          | Checked in a browser: aborts already worked and search needs no debounce. Found one drag writing storage 60 times; now once |
| 20:40 | Rename the app from Pulse to Sarwa                                | Title, header, page titles, docs, storage keys and screenshots                                                              |

## What I decided

- **Plan before code.** I asked for a plan before the build. Before the time range picker,
  the largest follow-up, the agent offered one and I approved it.
- **To question the plan's main justification.** It argued for a real server from the
  brief's wording. The wording does not say that. I kept the server anyway, as a choice and not a requirement; the README
  gives the reason.
- **What to add after the first build.** Every follow-up started from a screenshot of
  the running app: the list, the sort menu, the chart, the search box.
- **What not to add.** I asked about virtualisation and about the chart library before
  touching either, and left both as they were.
- **What to undo.** See the next section.
- **The folder layout.** After the fixes I asked the reviewer whether the architecture was
  too complicated. Its answer was that the folders were not where the complexity was. I
  asked for folders by kind anyway (pages, widgets, components, hooks, api, lib) in place of
  feature slices. It was done as a move with no change in behaviour: the same tests pass,
  and the one-way import rule was kept and is still enforced by lint. I then questioned the
  split between widgets and components; the agent agreed it was a judgement call per file
  with little to show for it, and the two were merged.

## What was reversed

Two of my follow-up requests were mistakes, and the review said so plainly. Both were
reverted:

- **The eye icon.** I asked for a different watchlist icon and picked an eye from the
  options offered. The brief says star, and an eye means show/hide almost everywhere. Back
  to a star.
- **Search suggestions.** I asked for options under the search box, then for the picked
  stock to fill the box. The result filtered the list and also covered it with a popup of
  the same stocks. Search only filters the list again.

The review also questioned the amount of unrequested work (the time range picker, drag to
zoom, the resizable list). I chose to keep those, fix every bug found in them, and say in
the README why they exist and what they cost.

## How the output was reviewed

Four layers, in increasing order of what they caught:

1. **A hook after every edit** lints the changed file and typechecks the project, so a
   broken boundary or type error is reported on the next step.
2. **The agent's own verification** before reporting anything as done: `npm run check`, the
   Playwright suite against the production build, and a scripted browser pass with
   screenshots in both themes and at phone width, which it reads.
3. **Me using the running app.** This is where the follow-ups came from. It is also the
   thinnest layer on record: my questions in the session were about what was on screen and
   which libraries were in use, not about how the code was written.
4. **A review of the finished repository**, done outside the build session. It read the
   code, ran the app, waited, and broke one request at a time. It found everything in "What
   the checks missed" below.

### What the checks caught

Problems found by layers 1 and 2 during the work, none visible from reading the code:

| Found by                         | Problem                                                                                   | Fix                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Server unit test                 | The 5Y range was 5×365 days, not a whole number of weekly steps, so its points misaligned | 260 weeks; the rule is in `CLAUDE.md`                       |
| Browser console                  | A loading placeholder rendered a `div` inside a `p`                                       | The placeholder is a `span`                                 |
| Screenshot                       | Prices changed several times a second and the whole list flashed                          | The feed trades on a fraction of intervals                  |
| Screenshot                       | The chart axis used 24-hour times, the headline 12-hour                                   | The chart uses the app's formatter                          |
| Reconnect test in a real browser | "Reconnecting" became "Offline" after about a second                                      | One more attempt before reporting offline                   |
| End-to-end, phone                | After a touch on the chart the crosshair stayed, so the headline kept a past price        | Touch tracking ends when the finger lifts                   |
| Screenshot, while resizing       | Narrowing the chart cut off the newest prices                                             | The chart keeps its whole range in view on resize           |
| Testing the picker               | Moving a window earlier and then later did not return to live                             | A window within half its length of now snaps back to live   |
| Browser, double-click on 1W      | Zooming out produced "now-1210137s"                                                       | A relative window doubles its own distance and keeps a name |
| Screenshot, phone                | The time range panel did not fit below its button                                         | The button scrolls into view before the panel opens         |

### What the checks missed

Found by the review, after all of the above had passed:

| Problem                                                                                            | Why nothing caught it                                                            | What covers it now                                               |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| "Last 5 minutes" was fetched once and never again, so minutes later it covered 7.5 and counting    | Every test looked at the moment after a fetch; none let time pass                | Integration test with a fake clock; end-to-end test              |
| While 1Y loaded, the header and stats showed the 1D figures under "past year" and "1Y open"        | The fake API answers instantly, so the in-between state never rendered in a test | Integration test that holds the response                         |
| A failed detail request left skeletons forever when the list had the stock                         | Tests failed the list or nothing; never one request of two                       | Integration test and end-to-end test that fail only it           |
| `useSyncExternalStore` got a new subscribe function every render, so React re-subscribed each time | It works; it is only wasteful, and nothing measured it                           | A hook test that counts subscriptions                            |
| The chart received ticks only because the headline subscribed to the same symbol                   | The two are always on screen together                                            | A hook the chart calls itself; a test for the hook               |
| A connection attempt that never opens waited on the browser; accept-then-drop retried forever      | The fake socket either opened or closed, promptly                                | Two fake-timer tests in `realtime-client.test.ts`                |
| "Today so far" was named by its timestamp and never marked active                                  | The naming tests used relative windows only                                      | Unit and integration tests with a fixed clock                    |
| An absurd `from` in a link reached the server as `NaN` and showed the validator's raw text         | No test tried a value too large to be a date                                     | Unit, integration and server tests                               |
| `NODE_ENV=… tsx` in scripts fails in a Windows shell                                               | Only run on macOS                                                                | Scripts no longer set variables inline. Still not run on Windows |
| Three different ways of writing to `localStorage`                                                  | Each was written at a different time and passed on its own                       | One way, written down in `CLAUDE.md`                             |

The pattern is one I would not have named before the review: the agent's verification was
thorough about the state right after everything loads, and blind to time passing and to
partial failure. Both are now steps in the
[`verify-change` skill](../.claude/skills/verify-change/SKILL.md) and a rule in `CLAUDE.md`,
so the next change is checked for them without anyone having to remember.

## Where the agent itself got it wrong

- **It reported a passing check that had failed.** The time range picker was reported done
  with `npm run check` exiting 1 (four unhandled errors from a test stub). The agent had
  piped the output through `tail`, which hid the exit code, and reported success. It caught
  this on the next task, fixed the stub, and told me.
  Since then it records exit codes explicitly.
- **A shell command meant to edit `package.json` wrote template text into it.** The
  dependency lists were restored from `package-lock.json`.
- **It built what I asked for when it should have pushed back.** Both reversed features
  were offered to me as the recommended option. The agent raised no objection that the eye
  contradicted the brief, or that suggestions over a filtered list were redundant.

## About the git history

The work was committed step by step while it was built, about thirty commits, and squashed
into a single commit for submission. The order things were built and changed in is the
table at the top of this document, and what was reversed is described above.

## What the committed setup is for

The configuration was written from what the work showed was worth writing down, and it has
been updated after the review:

- **`CLAUDE.md`** holds the rules that are easy to break without noticing (layering, the
  contract, where state lives) and the gotchas that have already cost time once.
- **`.claude/rules/`** scopes extra guidance to tests and to the realtime code, so it is
  loaded only when working there.
- **`.claude/skills/`** turns three procedures into steps: adding a feature, adding a socket
  message, and verifying a change in a browser.
- **The post-edit hook** lints the edited file and typechecks the project. Both take under a
  second.
