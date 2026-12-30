# Tasks

Story: #415

Files that change:

- `packages/surfaces/src/dashboard/ui/`: `DashboardScreen.tsx`, `DashboardScreen.module.scss`, `DashboardScreen.test.tsx`
- `apps/money-tracker/messages/en/dashboard-surface.json`, `apps/money-tracker/messages/uk/dashboard-surface.json`
- `apps/e2e/src/specs/dashboard.spec.ts`, `apps/e2e/src/support/element-box.ts`, and the four files `apps/e2e/baselines/dashboard-{light,dark}--{desktop,mobile}.png`
- `packages/surfaces/AGENTS.md`, `docs/specs/dashboard/spec.md`, and this folder

Nothing under `packages/features/src/transaction-form/` changes.

## Proof of each item

| Item | Proof |
|---|---|
| B1 | `DashboardScreen.test.tsx` (1.1, 1.2: types, loading, empty, failed), `dashboard.spec.ts` (2.1: the text in both languages) |
| B2 | `DashboardScreen.test.tsx` (1.1: the address without a query), `dashboard.spec.ts` (2.1: both languages) |
| B3 | `TransactionForm.test.tsx`, "starts as an expense of today in the default currency" (exists); `dashboard.spec.ts` (2.1: from a dashboard with another period and type) |
| B4 | `dashboard.spec.ts` (2.2) |
| B5 | `transactions.spec.ts`, "adds a transaction and lands on its month" (exists; it opens `/transactions/new` without a query, the address of the link) |
| B6 | `dashboard.spec.ts` (2.4, 2.5) |
| A1 | the rows above |
| A2 | 2.1 |
| A3 | 2.4 |
| A4 | `DashboardScreen.test.tsx` (1.1: the role `link`), `dashboard.spec.ts` (2.3) |
| A5 | 1.3; CI job `i18n-parity`; 2.1 |
| A6 | 3.1; CI job `e2e` (`visual.spec.ts`) |
| A7 | 3.3 |
| A8 | 4.3 |

## 1. The link

`DashboardScreen.test.tsx` mocks `Link` as `() => null`. Let the mock render an `<a>` with its `href` and children. It accepts a string and an object `{ pathname, query }`, because `Link` accepts both and other links of the app use the object; the links of the dashboard use strings today. `packages/surfaces/src/transactions/ui/test-support/TestLink.tsx` shows the pattern; do not import it: a surface never imports another surface. The texts of this test are the keys, for example `dashboardSurface.addTransaction`.

- [x] 1.1 Test: with no type, `income` and `expense`, on the empty cards that the file already sets up, the header has the link `dashboardSurface.addTransaction` with `href` exactly `/transactions/new`. Red first.
- [x] 1.2 Tests: the same link while every read is pending (start `prerender` with a `signal` and abort it after the shell has rendered, which gives the fallbacks; a signal that is aborted before the start gives an empty document; settle or drop the pending reads after the test), and when every read is rejected. Each test also checks that its state is really on the screen: no card title of an empty state while loading, the error messages of the cards after the failure.
- [x] 1.3 Add `addTransaction` to `dashboard-surface.json`: `Add transaction` in `en`, `Додати транзакцію` in `uk`.
- [x] 1.4 `DashboardScreen.tsx`: a `Button` with `component={Link}` and `href={ROUTES.transactionsNew}` in the header, after the title and outside every `Suspense`. The default variant and size, as on `TransactionsScreen`. No query.

## 2. The browser

Add to `apps/e2e/src/specs/dashboard.spec.ts`. The operator is read-only: these tests open and cancel the form and save nothing. For 2.1 and 2.2 start from `/dashboard?dateFrom=2024-12-01&dateTo=2024-12-31&type=income`. Write 2.4 and 2.5 before 2.6 and see 2.4 fail on the column layout.

- [x] 2.1 Test, in English and in Ukrainian (`/uk/dashboard`): one click on the link opens `/transactions/new` or `/uk/transactions/new`; check the whole address, so a query or a wrong language fails. In English also check the form: "Expense" is pressed, the currency is UAH, the date is today in UTC (the time zone of the suite).
- [x] 2.2 Test: open the form with the link and choose "Cancel". The page is `/transactions` with the heading "Transactions", the month navigator shows the month of the latest transaction (February 2025 for the operator), as from the menu, and the address has no `period`, `type` or `page`. The default sort order in the address (`sortBy=date&sortOrder=desc`) is how "Cancel" works today and stays.
- [x] 2.3 Test: focus the field "From", press Shift+Tab. The link is focused and has a solid outline (`toHaveCSS`). Enter opens the form.
- [x] 2.4 Test at 360×800, in English and in Ukrainian, after `document.fonts.ready`: the middles of the title and of the link have the same height (tolerance 1 px), the title starts at the left edge of the header, the link ends at its right edge, each text is on one line, and the document has no side overflow. The helpers are in `src/support/element-box.ts`. A `<header>` inside `<main>` has no role `banner`: take the parent of the heading. Check the same line once at `DESKTOP_VIEWPORT` too.
- [x] 2.5 Test, in English and in Ukrainian: at 320×568 with the normal text, and at 360 and 320 px with twice the font size and line height on the title and on the link. The font tokens are in `px`, so set the computed values doubled on both elements; a change of the root font size has no effect. The title and the link lie inside the header and do not overlap, and neither of them nor the header has side overflow (`checkHasSideOverflow`). The text of the title and of the link also lies inside its own element vertically: `scrollHeight <= clientHeight` on each, with a new helper `checkHasVerticalOverflow` next to `checkHasSideOverflow`. The link has a fixed height of 40 px today, so wrapped text leaves its box while the box itself still passes the other checks. In Ukrainian at 320 px with the doubled text, also check that the text of the link is on more than one line (`checkIsOnOneLine` is false): without a wrapped case the vertical check proves nothing. Check the header here, not the document: the rest of the page is not part of the story.
- [x] 2.6 `DashboardScreen.module.scss`: the header is a wrapping row at every width (`flex-flow: row wrap`, `align-items: center`, `justify-content: space-between`, the gap stays). Remove the `media-m` block and then the unused `@use`. Give the link a class of this module that lets its text wrap and its height grow with the text: `white-space: normal`, `height: auto`, `min-height: 40px` (the height of the normal button). It needs no `max-width`: a flex item whose text wraps already shrinks to the line. The class is always there, not only for text wider than the header: the height has to grow as soon as the text is taller than 40 px, on one line too. One line of doubled text is exactly 40 px high, in English too, so any larger text needs it. Write `white-space` first and see the vertical check of 2.5 fail on the fixed height, then add `height` and `min-height`. At the normal text size the link looks like the normal button. Check that this class wins over the styles of `Button` in the production build. Do not change `Button` itself, and never cut the text.

## 3. What a user sees

- [x] 3.1 Baselines. On a desktop the link covers about 0.5 % of the picture, below the tolerance of 1 %, so `test:e2e:update` would leave the desktop files as they are. First run `visual.spec.ts` without an update: every screen except the dashboard is green against its old baseline. Then rewrite only the dashboard: `pnpm --filter @supertool/e2e test:e2e --build --update-snapshots=all --grep=dashboard src/specs/visual.spec.ts`. `git status` shows exactly the four `dashboard-*` files; look at each before the commit.
- [x] 3.2 Visual QA as `docs/ai/knowledge/visual-qa.md` says: the dashboard in both themes, both sizes and 360 px, `en` and `uk`, with the focus and the hover of the link.
- [x] 3.3 `git diff --stat origin/main -- packages/features/src/transaction-form` prints nothing.

## 4. Docs, archive and gates

- [x] 4.1 `packages/surfaces/AGENTS.md`, the line of `dashboard/`: the screen also has the link to the form of a new transaction.
- [x] 4.2 Apply the delta to `docs/specs/dashboard/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-open-transaction-form-from-dashboard/`.
- [x] 4.3 `pnpm gates` is green on the last commit of the branch, and `pnpm --filter @supertool/e2e test:e2e --build src/specs/dashboard.spec.ts` is green.
