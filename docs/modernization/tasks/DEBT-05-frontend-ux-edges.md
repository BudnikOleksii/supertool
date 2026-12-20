---
id: DEBT-05
title: Carried-over debt — transactions, dashboard, navigation and landing UX edges (frontend)
workstream: backlog
status: todo
depends_on: [ARCH-03]
touches: [apps/money-tracker/src/, packages/shell/, packages/next-shared/]
size: L
human_gate: true
---
## Goal
Fix the known UX edge cases of the money-tracker screens. Most rows are small; pick them up when the surrounding slice is migrated (ARCH-08) or touched.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

- Depends on ARCH-03 so that each fix is covered by the e2e safety net. Items inside a slice are best done right after that slice is migrated in ARCH-08.

## Items — transactions
| # | Item | Origin | Where (under `apps/money-tracker/src/`) |
|---|---|---|---|
| 1 | Create/edit redirects keep only `period` (+ an approximate `page`), not the active filter and sort; the user lands on the unfiltered month. Carry a `from` / returnTo value from the list. | 2-5 | `app/[locale]/transactions/utils/redirect-to-transaction-month.ts`, `actions/{create,update}-transaction.ts` |
| 2 | The redirect page math uses the unfiltered month total, so with filters active the target page can be wrong. | 2-5 | `transactions/utils/redirect-after-transaction-delete.ts` |
| 3 | The edit-mode page jump ignores the same-date `id` tiebreaker and can land on a page without the edited row. | 2-4 | `transactions/utils/redirect-to-transaction-month.ts` |
| 4 | `MonthStepper` computes next/prev from the render-time `period`; a fast double-click can land one month off. Add a pending-navigation guard. | 2-2 | `transactions/components/month-stepper/` |
| 5 | `CategoryPicker` cannot select a third-level category (one child level only). Latent: seed data is two-level. Same limit in the by-category accordion. | 4-2, 5-6 | `transactions/components/category-picker/` |
| 6 | `CategoryPicker` keyboard polish: no Home/End/typeahead, no arrow wrap, ArrowDown on the closed trigger does not open. | 4-2 | same |
| 7 | The category-picker-open visual-QA matrix (light/dark × 390/desktop) was never completed. | 6-1 (retro 6 action 2) | — |
| 8 | Bulk delete: the over-cap select-all path is unreachable at page size 50, and `onOverCap` fires inside a `setState` updater (impure, double-fires under StrictMode). | 6-2 (retro 6) | `components/bulk-delete/` |
| 9 | Bulk delete: Escape during an in-flight delete drops the total-failure feedback. Gate close/Escape while pending. | 6-2 (retro 6) | same |
| 10 | Bulk delete: "re-select failed ids for retry" is a dead path, because the API returns only permanent `NOT_FOUND` and the re-selected rows are gone from the re-rendered list. Drop re-selection or map it to the real failure model. | 6-2, retro 6 action 3 (still open in retro 7) | same |
| 11 | `BulkDeleteContext.ts` is not a component file, so it should be kebab-case (`bulk-delete-context.ts`). `types.ts` re-exports a generated type under an alias. | 6-2 (retro 6) | same |
| 12 | `downloadBlob` revokes the object URL synchronously after `click()`; defer it for large downloads in Firefox. | 6-3 (retro 6) | export util |
| 13 | The `X-Result-Truncated` export header is not consumed by the frontend (export cap 10k rows). | 6-3 (retro 6) | export action/UI |
| 14 | By-category view: an out-of-range `?page=` shows the empty state with no way back; the landing empty-state copy implies an empty period; the accordion shows no income/expense indicator; a childless top-level category renders an empty expand affordance. | 5-6 (retro 5) | `transactions/by-category/` |

## Items — dashboard
| # | Item | Origin | Where |
|---|---|---|---|
| 15 | The `period` / date-range params have no far-future or far-past bound; the stepper walks forever into empty months. Bound the dashboard and the transactions list together. | 3-1 | dashboard + transactions search-param parsing |
| 16 | `DashboardTrendContent` renders a permanent blank placeholder if a CSS token read returns empty (no fallback color, no error state). The recharts chart has no automated render test. | 3-3 | `dashboard/components/dashboard-trend/DashboardTrendContent.tsx` |
| 17 | `grid` and `outline` map to the same token in `CHART_COLOR_TOKENS`; collapse to one field. | 4-4 | same |
| 18 | The trend tooltip `formatter` picks the series by comparing the translated name, and falls back to `String(value)` (a float bar height) for the amount. Match on `dataKey` and always use the string amount (hard rule 1 spirit). | 4-4 | same |
| 19 | `formatMonthLabel` yields "Invalid Date" ticks for a malformed `month`. | 4-4 | `dashboard/components/dashboard-trend/DashboardTrend.tsx` |
| 20 | Filter bar: clearing one date input resets both bounds to the auto-fit default. | 5-5 (retro 5) | dashboard filter bar |
| 21 | Trend `Suspense` is over-keyed on `dateFrom`; recent-transactions has no `NO_CURRENCY` guard; `overflow: hidden` on the chart may clip edge tooltips at 390px; `DashboardSummary` decides emptiness through `Number()` coercion of string amounts. | 5-5 (retro 5), 3-1 | `dashboard/components/` |
| 22 | `getPeriodFromDate` silently turns a malformed/empty API date into the current month, and that branch is untested. | 4-3 | `utils/period.ts` |
| 23 | The latest-transaction lookup borrows `DEFAULT_SORT_BY` / `DEFAULT_SORT_ORDER`; changing the default list sort would silently break "latest date". Use dedicated constants. | 4-3 | `actions/fetch-latest-transaction-date.ts` |

## Items — navigation, shell, landing
| # | Item | Origin | Where |
|---|---|---|---|
| 24 | Active-route detection is split: `getActiveHref` (prefix match) only drives submenu auto-open, while `aria-current` comes from `NavigationLink` exact match, which is also locale-naive. Deep paths highlight no nav item. Unify the two matchers. | 4-1, 1-4 | `packages/shell/.../AppSidebar.tsx`, `packages/next-shared/src/i18n/navigation/NavigationLink.tsx` |
| 25 | The sidebar brand may clip to "Mor Trac" in the expanded rail (seen in one capture, likely an artifact). Verify on the live UI. | 4-1 | `packages/shell/.../AppSidebar.module.scss` |
| 26 | The landing full-bleed bands cancel the shell `<main>` padding with hard-coded negative margins; a shell padding change brings back horizontal overflow with no signal. Add a shared full-bleed utility or document the coupling. | 7-4 | `app/[locale]/components/landing/landing-page/LandingPage.module.scss`, `packages/shell/.../AppShell.module.scss` |
| 27 | The public `<footer>` sits inside `<main>`, so it is not a `contentinfo` landmark. | 7-4, retro 7 action 5 | landing + shell layout |
| 28 | Ukrainian landing reviews use Latin curly quotes instead of «guillemets». | 7-4 (retro 7) | `messages/uk/` |

## Acceptance criteria
- Every item is either fixed with a test (and visual QA for visible changes), or closed with a one-line reason in this card.
