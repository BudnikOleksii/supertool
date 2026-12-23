---
id: DEBT-05
title: Carried-over debt — transactions, dashboard, navigation and landing UX edges (frontend)
workstream: backlog
status: done
depends_on: [ARCH-03]
touches: [apps/money-tracker/src/, packages/shell/, packages/next-shared/]
size: L
human_gate: false
---
## Goal
Fix the known UX edge cases of the money-tracker screens. Most rows are small; pick them up when the surrounding slice is migrated (ARCH-08) or touched.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- **Every item is moved, so this card is `done`**: the work is tracked in the receiving ARCH cards under "Carried-over debt (from DEBT triage)". No item is a user-facing defect that justifies a fix in the legacy structure.
- Item 10 is a decision: the dead "re-select failed ids" path is removed, not rebuilt (T-68).
- Same root cause: items 1, 2 and 3 (the redirect after a mutation ignores filter, sort and tiebreak); items 15 and 22 with DEBT-03 #7 (all in the month model, now `packages/entities/src/period/model/period.ts`); items 10, DEBT-04 #4 and #12 (bulk-delete failure model); item 13 and the header test in DEBT-04 #13 (export truncation); item 5 and the root CTE of DEBT-04 #1 (category depth).
- Path changes since the ledger: `MonthStepper` is now `MonthNavigator` in `apps/money-tracker/src/components/month-navigator/`; bulk delete lives in `apps/money-tracker/src/components/bulk-delete/`.

## Items — transactions
| # | Item | Origin | Where (under `apps/money-tracker/src/`) | Verdict |
|---|---|---|---|---|
| 1 | Create/edit redirects keep only `period` (+ an approximate `page`), not the active filter and sort; the user lands on the unfiltered month. Carry a `from` / returnTo value from the list. | 2-5 | `app/[locale]/transactions/utils/redirect-to-transaction-month.ts`, `actions/{create,update}-transaction.ts` | done in ARCH-08 (PR A): the links to the form carry the type, category, text search and sort of the list, and a save returns to them; tests in `packages/features/src/transaction-form/api/` and e2e, requirement in `docs/specs/transactions/spec.md` |
| 2 | The redirect page math uses the unfiltered month total, so with filters active the target page can be wrong. | 2-5 | `transactions/utils/redirect-after-transaction-delete.ts` | done in ARCH-07 (07b): the count uses the type, category and text filter of the view, and the redirect keeps the text search too; tests in `packages/features/src/transaction-delete/api/`, requirement in `docs/specs/transactions/spec.md` |
| 3 | The edit-mode page jump ignores the same-date `id` tiebreaker and can land on a page without the edited row. | 2-4 | `transactions/utils/redirect-to-transaction-month.ts` | done in ARCH-08 (PR A): after a save the pages of the view are read until one holds the row, so the order of the API decides; tests in `packages/features/src/transaction-form/api/redirect-to-saved-transaction/` and e2e |
| 4 | `MonthNavigator` computes next/prev from the render-time `period`; a fast double-click can land one month off. Add a pending-navigation guard. | 2-2 | `apps/money-tracker/src/components/month-navigator/` (the component is `MonthNavigator`) | done in ARCH-08 (PR A): the navigator shows the target month at once and counts the next step from it, so two quick steps move two months; tests in `packages/features/src/period-select/ui/MonthNavigator.test.tsx` and e2e |
| 5 | `CategoryPicker` cannot select a third-level category (one child level only). Not latent (checked in ARCH-06): the API and the category form accept a subcategory as a parent, so a user can create a third level. Same limit in the by-category accordion. | 4-2, 5-6 | `packages/entities/src/category/ui/CategoryPicker.tsx`, `modules/transaction-categories/` | done in ARCH-08 (PR D): the API rejects a third level on create, on update and in a delete that moves subcategories; the form and the delete dialog offer only main categories (T-116); tests in `modules/transaction-categories/`, `packages/features/src/categories-manage/` and e2e, requirement in `docs/specs/categories/spec.md` |
| 6 | `CategoryPicker` keyboard polish: no Home/End/typeahead, no arrow wrap, ArrowDown on the closed trigger does not open. | 4-2 | same | done in ARCH-06 (06c): Home, End, typeahead, wrapping arrows and ArrowDown on the closed trigger; tests in `packages/entities/src/category/ui/CategoryPicker.test.tsx`, requirement in `docs/specs/categories/spec.md` |
| 7 | The category-picker-open visual-QA matrix (light/dark × 390/desktop) was never completed. | 6-1 (retro 6 action 2) | — | done in ARCH-06 (06c): 32 captures (form and filters, without a selection and with a selected subcategory, light/dark × 390/1440, en/uk) looked at; the panel width in the desktop filters, the clipped descenders, corners and focus ring are fixed |
| 8 | Bulk delete: the over-cap select-all path is unreachable at page size 50, and `onOverCap` fires inside a `setState` updater (impure, double-fires under StrictMode). | 6-2 (retro 6) | `components/bulk-delete/` | done in ARCH-08 (PR A): the cap is a pure rule in `packages/features/src/bulk-delete/model/selection.ts` and its message is set outside the state updater. The rule stays although a page of 50 rows cannot reach it: it guards a larger page size, up to the API limit of 100 |
| 9 | Bulk delete: Escape during an in-flight delete drops the total-failure feedback. Gate close/Escape while pending. | 6-2 (retro 6) | same | done in ARCH-08 (PR A): the dialog ignores a close while the delete runs; test in `packages/features/src/bulk-delete/ui/BulkDeleteProvider.test.tsx` |
| 10 | Bulk delete: "re-select failed ids for retry" is a dead path, because the API returns only permanent `NOT_FOUND` and the re-selected rows are gone from the re-rendered list. Drop re-selection or map it to the real failure model. | 6-2, retro 6 action 3 (still open in retro 7) | same | done in ARCH-08 (PR A): nothing stays selected after an answered delete (T-68), and the message no longer says so; tests in `packages/features/src/bulk-delete/ui/BulkDeleteProvider.test.tsx` |
| 11 | `BulkDeleteContext.ts` is not a component file, so it should be kebab-case (`bulk-delete-context.ts`). `types.ts` re-exports a generated type under an alias. | 6-2 (retro 6) | same | done in ARCH-08 (PR A): `ui/selection-context/bulk-delete-context.ts` is a private strict context, and the alias in `types.ts` is gone |
| 12 | `downloadBlob` revokes the object URL synchronously after `click()`; defer it for large downloads in Firefox. | 6-3 (retro 6) | export util | done in ARCH-07 (07a): the URL lives 40 seconds after the click; test in `packages/features/src/transactions-export/ui/export-menu/download-blob.test.ts` |
| 13 | The `X-Result-Truncated` export header is not consumed by the frontend (export cap 10k rows). | 6-3 (retro 6) | export action/UI | done in ARCH-07 (07a): the port returns `isTruncated`, the file is still downloaded and a message under the button names the limit; tests in the adapter and in `packages/features/src/transactions-export/`, requirement in `docs/specs/import-export/spec.md` |
| 14 | By-category view: the landing empty-state copy implies an empty period; the accordion shows no income/expense indicator; a childless top-level category renders an empty expand affordance. (An out-of-range `?page=` is handled: the detail list redirects.) | 5-6 (retro 5) | `transactions/by-category/` | moved → ARCH-08 (`transactions-by-category`) |

## Items — dashboard
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 15 | The `period` / date-range params have no far-future or far-past bound; the stepper walks forever into empty months. Bound the dashboard and the transactions list together. | 3-1 | dashboard + transactions search-param parsing | done in ARCH-06 (06b): January 2000 to December of next year (T-115); the steppers stop there, the URL params fall back like malformed ones; tests in `packages/entities/src/period/`, `utils/parse-dashboard-search-params.test.ts` and e2e |
| 16 | `DashboardTrendContent` renders a permanent blank placeholder if a CSS token read returns empty (no fallback color, no error state). The recharts chart has no automated render test. | 3-3 | `dashboard/components/dashboard-trend/DashboardTrendContent.tsx` | done in ARCH-08 (PR C): the bars take CSS variables, so there is no token read and no placeholder any more; render tests of the chart in `packages/features/src/analytics/ui/DashboardTrend.test.tsx`, both themes in e2e |
| 17 | `grid` and `outline` map to the same token in `CHART_COLOR_TOKENS`; collapse to one field. | 4-4 | same | done in ARCH-08 (PR C): `CHART_COLOR_TOKENS` is gone; the grid and the outline have one variable in `packages/features/src/analytics/ui/bar-chart/bar-chart-style.ts` |
| 18 | The trend tooltip `formatter` picks the series by comparing the translated name, and falls back to `String(value)` (a float bar height) for the amount. Match on `dataKey` and always use the string amount (hard rule 1 spirit). | 4-4 | same | done in ARCH-08 (PR C): the tooltips pick the series by `dataKey` and format the string of the API, in the trend and in the daily spending; tests in `packages/features/src/analytics/ui/` and `packages/features/src/analytics/model/trend-chart.test.ts` |
| 19 | `formatMonthLabel` yields "Invalid Date" ticks for a malformed `month`. | 4-4 | `dashboard/components/dashboard-trend/DashboardTrend.tsx` | done in ARCH-08 (PR C): a malformed month is shown as it is; tests in `packages/features/src/analytics/model/trend-chart.test.ts` |
| 20 | Filter bar: clearing one date input resets both bounds to the auto-fit default. | 5-5 (retro 5) | dashboard filter bar | done in ARCH-08 (PR C): a cleared date resets only its own bound, and a typed date applies only when it is complete and inside the bounds; tests in `packages/features/src/analytics/model/`, `packages/features/src/analytics/ui/DashboardFilters.test.tsx` and e2e, requirement in `docs/specs/dashboard/spec.md` |
| 21 | Trend `Suspense` is over-keyed on `dateFrom`; recent-transactions has no `NO_CURRENCY` guard; `overflow: hidden` on the chart may clip edge tooltips at 390px; `DashboardSummary` decides emptiness through `Number()` coercion of string amounts. | 5-5 (retro 5), 3-1 | `dashboard/components/` | done in ARCH-08 (PR C): the key of the trend is the end of its window; a transaction without a currency shows the bare amount; emptiness is decided on the string. The tooltip is not clipped: `recharts` keeps it inside the chart, checked at 390px on the first and the last month (e2e guard); closed. Tests in `packages/features/src/analytics/` and `apps/money-tracker/src/app/[locale]/dashboard/page.test.tsx` |
| 22 | `getPeriodFromDate` silently turns a malformed/empty API date into the current month, and that branch is untested. | 4-3 | `packages/entities/src/period/model/period.ts` | done in ARCH-06 (06b): `getPeriodFromDate` throws a `RangeError` that names the value, so the page fails instead of showing the current month; tested |
| 23 | The latest-transaction lookup borrows `DEFAULT_SORT_BY` / `DEFAULT_SORT_ORDER`; changing the default list sort would silently break "latest date". Use dedicated constants. | 4-3 | `packages/entities/src/period/api/fetch-latest-transaction-date.ts` | done in ARCH-05 (05c): the lookup has its own sort constants; test next to the reader |

## Items — navigation, shell, landing
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 24 | Active-route detection is split: `getActiveHref` (prefix match) only drives submenu auto-open, while `aria-current` comes from `NavigationLink` exact match, which is also locale-naive. Deep paths highlight no nav item. Unify the two matchers. | 4-1, 1-4 | `packages/shell/.../AppSidebar.tsx`, `packages/next-shared/src/i18n/navigation/NavigationLink.tsx` | moved → ARCH-09 (09a, `app-frame`) |
| 25 | The sidebar brand may clip to "Mor Trac" in the expanded rail (seen in one capture, likely an artifact). Verify on the live UI. | 4-1 | `packages/shell/.../AppSidebar.module.scss` | moved → ARCH-09 (09a, `app-frame`): verify on the live UI first; close if it was a capture artifact |
| 26 | The landing full-bleed bands cancel the shell `<main>` padding with hard-coded negative margins; a shell padding change brings back horizontal overflow with no signal. Add a shared full-bleed utility or document the coupling. | 7-4 | `app/[locale]/components/landing/landing-page/LandingPage.module.scss`, `packages/shell/.../AppShell.module.scss` | moved → ARCH-09 (09b, landing surface) |
| 27 | The public `<footer>` sits inside `<main>`, so it is not a `contentinfo` landmark. | 7-4, retro 7 action 5 | landing + shell layout | moved → ARCH-09 (09b, landing surface) |
| 28 | Landing reviews use Latin curly quotes in both locales: they are hard-coded as entities in `ReviewsSection.tsx`, not in the messages. Ukrainian needs «guillemets», so the quote marks must come from the messages. | 7-4 (retro 7) | `app/[locale]/components/landing/reviews-section/ReviewsSection.tsx` | moved → ARCH-09 (09b, landing surface) |

## Items — found after the triage
These were found in ARCH-07, in code that is migrated already, so no wave carries them. The `transactions-export` slice owns both. The card stays `done`: each item waits for its trigger, and then it becomes a story or an issue.

| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 29 | The export ignores the text search of the list: a user who exports a searched list gets rows they did not search for. The export endpoint has no `search` parameter. | ARCH-07 (07a) | `packages/features/src/transactions-export/model/export-filter-query.ts`, `apps/api/src/modules/transactions/` | open, owner `transactions-export`. Trigger: `transactions-list` moves the search (ARCH-08 PR F), or the export endpoint changes for another reason, whichever is first |
| 30 | After an export the keyboard focus is on the page and not on the button, because the button is disabled while the export runs. | ARCH-07 (07a) | `packages/features/src/transactions-export/ui/ExportMenu.tsx` | open, owner `transactions-export`. Trigger: the next change of `ExportMenu`, or an accessibility pass over the pending state of buttons |

## Items — found in ARCH-08 PR D
Found in the categories and in the delete of the account, in code that is migrated already. Each item waits for its trigger, and then it becomes a story or an issue.

| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 31 | A user who chooses a parent and then changes the type keeps the hidden parent of the old type, and the server rejects the save. The message is clear now, but the form should drop the parent. | ARCH-08 PR D | `packages/features/src/categories-manage/ui/CategoryForm.tsx` | open, owner `categories-manage`. Trigger: the next change of `CategoryForm` |
| 32 | A category that is stored on a third level is not in the category list, which shows two levels. A user reaches its form only by the address. No new one can appear (T-116). | ARCH-08 PR D | `packages/features/src/categories-manage/ui/category-list/CategoryTree.tsx` | open, owner `categories-manage`. Trigger: a user has such a row |
| 33 | Two requests at the same moment can still make a third level: a new subcategory under "A" while "A" moves under "B". The checks take no lock on the rows. | ARCH-08 PR D | `apps/api/src/modules/transaction-categories/transaction-categories.service.ts` | open, owner ARCH-11 (API boundaries). Trigger: the next change of the write path of the categories, or a runtime with more than one user per account |
| 34 | Escape during a running delete of the account closes the dialog; when the delete fails after that, its message waits for the next opening. | ARCH-08 PR D | `packages/features/src/delete-account/ui/delete-account-section/use-delete-account.ts` | open, owner `delete-account`. Trigger: the next change of the dialog; the category and bulk delete dialogs show the fix |
| 35 | `getDescendantIdSet` has no caller since the category form offers only main categories. It stays with its tests, because the worker of PR D may not delete tests. | ARCH-08 PR D | `packages/entities/src/category/model/category-hierarchy.ts` | open, owner `entities/category`. Trigger: the next change of the file; delete it with its two tests |

## Acceptance criteria
- Every item is either fixed with a test (and visual QA for visible changes), or closed with a one-line reason in this card.
