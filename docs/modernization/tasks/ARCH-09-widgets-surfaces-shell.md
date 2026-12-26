---
id: ARCH-09
title: Wave 5 — widgets (app-frame), 7 surfaces, app-shell; thin apps/money-tracker
workstream: WS3
status: done
depends_on: [ARCH-08]
touches: [packages/widgets/ (new layer), packages/surfaces/, packages/app-shell/, packages/shell/, packages/next-shared/, apps/money-tracker/]
size: L
human_gate: false
---
## Goal
Compose the screens from slices, move the frame (providers, proxy, i18n mechanics, guards, layout chrome) into `app-shell` and `widgets`, and leave `apps/money-tracker` as route files + tool config + messages.

## Context
- `docs/architecture/target-architecture.md` §4 (widget admission criteria, the `app-frame` slice, the 7 surfaces and their public entries), §5 (composition roots), §7, §10 (contexts), §11 (i18n mechanics), §15.
- Decisions: T-40, T-43, T-49, T-53. Capability for the frame: `navigation` (T-57); `09a` writes its baseline spec in `docs/specs/navigation/spec.md`.
- `_sources/arch-2-approach.md` sections on `widgets/*`, `surfaces/*`, `app-shell`, `apps/*`
- `_sources/arch-3-migration-plan.md` waves 19–23, 26, 28
- Memories: `shell-sidebar-layout-decision`, `verify-middleware-redirect-changes-live`

## How to run this
This card is a **container**. Workers of the orchestrator session run it in seven PRs, at most three at a time (T-146, as T-118 for ARCH-08). The card stays open until PR G is merged.

| PR | Sub-task | With the debt | Starts after |
|---|---|---|---|
| A | 09a: the package `widgets` with `app-frame` | the three items of 09a | — |
| B | 09b: the package `surfaces` with `auth` and `settings` | — | — |
| C | 09b: `landing` | the four items of 09b | A and B |
| D | 09b: `transactions` | DEBT-06 #21 | A and B |
| E | 09b: `dashboard`, `categories`, `onboarding` | DEBT-06 #19 and #26 | A and B |
| F | 09c | — | C, D and E |
| G | 09d | the two items of 09d, DEBT-06 #27 | F |

## Sub-tasks
- **09a — widgets.** Create the new `@supertool/widgets` layer with one slice, `app-frame`: everything in `packages/shell` (app shell, top bar, sidebar and mobile drawer, tool nav, user menu with theme and locale switchers). `SidebarContext` becomes a private strict context of the slice (T-53). The legacy `packages/widgets` was deleted by the ARCH-08 `auth` unit, so the name is free; delete `packages/shell`.
- **09b — surfaces.** One unit per surface, in parallel: `landing`, `auth`, `onboarding`, `dashboard`, `transactions`, `categories`, `settings`. Each has one public `ui` entry per route (§4). Surfaces contain only `ui/` and `lib/`, hold no state, call no port and fill the slots of the slices they compose. Route `page.tsx` files get the ports and bound actions and render the surface entry.
- **09c — app-shell.**
  - Move here: the provider tree and document shell (from `layout.tsx`), the frame composition (`AppShellSection.tsx`), the proxy factory (auth gating + next-intl, from `proxy.ts`), the next-intl request-config factory (its error handlers are in `packages/app-shell/src/i18n/` since ARCH-05 `05b`), the route guard `requireOnboardedProfile`.
  - The composition roots and `server-actions/` already exist from ARCH-05 and ARCH-08.
- **09d — thin app.** `apps/money-tracker` is left with route files, the `proxy.ts` and `i18n/request.ts` entries, `tool.config.ts`, messages, the namespace → file map and the Next config, nothing else.

## Acceptance criteria
- `packages/shell` is deleted (`packages/next-shared` goes away in ARCH-05 `05c`).
- `apps/money-tracker/src` holds only `app/**` route files, the two framework entries and config.
- Redirects, locale switching and auth gating are verified in the running app.
- e2e and visual QA pass in both themes, including the mobile drawer.

## Carried-over debt (from DEBT triage)
Moved here by the triage of 2026-12-21 (T-66). Each line is an acceptance item of the sub-task or slice named: fix it with a test while the code is moved, or close it with a one-line reason in the DEBT card. The full text of an item is in its DEBT card.

**09a — widgets (`app-frame`)**
- DEBT-01 #7 — the shell locale switch returns early without `userName`, and a rejected persist blocks the visible switch.
- DEBT-05 #24 — active-route detection is split between `getActiveHref` and the exact-match `NavigationLink`; unify the matchers.
- DEBT-05 #25 — the sidebar brand may clip in the expanded rail: verify on the live UI first.

**09b — surfaces (landing)**
- DEBT-01 #11 — the authenticated landing-page test mocks `redirect` as non-throwing.
- DEBT-05 #26 — the landing full-bleed bands cancel the shell `<main>` padding with hard-coded negative margins.
- DEBT-05 #27 — the public `<footer>` sits inside `<main>`, so it is not a `contentinfo` landmark.
- DEBT-05 #28 — review quote marks are hard-coded in `ReviewsSection.tsx`; Ukrainian needs «guillemets» from the messages.
- The text under the two big headings of the landing (`HeroSection`, `CtaSection`) stands right under the heading. Both had a `margin-top` that `Typography` overrode, because it had the same specificity and `Typography` came later in the CSS of the build. The moves of 09b changed that order, so the margins were removed to keep the page as it was. Decide if the gap is wanted; if so, set it with a double class selector (`.claude/rules/styles.md`).

**09d — thin app**
- `apps/money-tracker` has no `error.tsx` (seen in ARCH-06): an error thrown during a render, such as a malformed date of the latest transaction, shows the default page of Next.js. Add an error page in both locales with a way to try again.
- DEBT-07 #8 (closed there) — re-check the `outputFileTracingRoot` ↔ `web.Dockerfile` coupling when the app layout changes.

**09c — app-shell**
- `NavigationLink` of `@supertool/lib` compares the exact path and has two users left, the links between sign-in and sign-up, which never lead to the open page. Replace them with `Link` and delete the component (left by 09a, which gave the frame its own matcher).

## Outcome of PR A (2026-12-26): `app-frame`

- `packages/shell` is deleted. `@supertool/widgets` has the slice `app-frame` with the public files `ui/AppShell`, `ui/nav-item`, `model/active-route` and `model/theme-option`, and no limit in the contour. `SidebarContext` is private and strict.
- The namespace `navigation` is `appFrame` now, in `app-frame.json` (T-49).
- DEBT-01 #7 and DEBT-05 #24: done. DEBT-05 #25: closed, not a defect.
- `docs/specs/navigation/spec.md` is written.
- Left: the language switch opens the same path without its query, so the month or the filters of a list are lost. It was so before. Owner: `app-frame`. Trigger: 09c, which moves the host of the frame.

## Outcome of 09b, part 1 (2026-12-26): `auth`, `settings`

- New package `@supertool/surfaces` with `SignInScreen`, `SignUpScreen` and `SettingsScreen`. `packages/surfaces/AGENTS.md` describes what stays in the route and how to add the next surface.
- `SignInScreen` takes the bound `fetchSignedInLocale` as the prop `fetchLocaleAction`, because a surface does not import `app-shell`.
- The namespaces `signInPage` and `signUpPage` became `authSurface`, `settingsPage` became `settingsSurface` (T-147).
- No limit of `apps/money-tracker` went down: none of the violations it counts was in these three routes.
- Left for the other parts of 09b: `landing`, `onboarding`, `dashboard`, `transactions`, `categories`.

## Outcome of 09b, part 2 (2026-12-26): `dashboard`, `categories`, `onboarding`

- `DashboardScreen`, `CategoriesScreen`, `CategoryNewScreen`, `CategoryEditScreen` and `OnboardingScreen` in `@supertool/surfaces`. The routes keep every read that can redirect: the profile, the range of the dashboard, the categories of the two form pages.
- `CategoriesStepWithImport` holds no state, so it moved unchanged: a private client component that fills the slot of `CategoriesStep`. The state of the step stays in the feature.
- The namespaces `dashboardPage`, `categoriesPage` and `onboardingPage` became `dashboardSurface`, `categoriesSurface` (one section per screen, and `form` for the two form screens) and `onboardingSurface`.
- No limit of `apps/money-tracker` went down: none of the violations it counts was in these five routes.
- DEBT-06 #19: the description of the onboarding card stands on the left.
- DEBT-06 #26: the message of a failed request in the categories step goes away when an import or its preview starts, and when the import succeeds.

## Outcome of 09b, `landing` (2026-12-26)

- `@supertool/surfaces` has `LandingScreen` and `LandingFooter`. The namespace `homePage` is `landingSurface` now. The limits of `apps/money-tracker` went down: `ui-vendors` 5 → 3, `allowed-modules` 9 → 4.
- DEBT-01 #11 and DEBT-05 #26, #27, #28: done. T-150 is the contract with the frame for #26 and #27.
- Left for 09c: `AppShellSection` compares the path with `/` to show the footer; the comparison moves with it.

## Outcome of 09b, the `transactions` surface (2026-12-26)

- Six screens in `packages/surfaces/src/transactions`, one per route under `transactions/`. The route keeps the read of the period, the categories and the transaction, because each of them can redirect; a screen gets the result.
- The namespaces `transactionsPage`, `transactionsByCategoryPage` and `transactionsImportPage`, and the page texts of `transactionForm`, became `transactionsSurface`.
- `apps/money-tracker` lowers `adapter-boundaries/ui-vendors` from 3 to 2.
- `components/read-failure-alert/` of the app is deleted: the `transactions` surface has its own `ReadFailureAlert`, and no route uses the old one.
- DEBT-06 item 21 is done in the same PR.

## Outcome of 09c (2026-12-26): `app-shell`

- `@supertool/app-shell` has the document (`AppDocument`), the providers (`AppProviders`), the host of the frame (`AppFrame` and `AppShellSection`), `createProxy()`, `createRequestConfig(fetchMessages)` and the guard, which is now `requireOnboardedProfile({ backendApi, locale })` as in §7 of the architecture document.
- `proxy.ts` and `i18n/request.ts` are thin entries. The app passes in what depends on the tool: the navigation items, the messages, the footer of the landing page.
- The limits of `apps/money-tracker` went down: `next-boundaries/allowed-modules` 4 → 0, `adapter-boundaries/ui-vendors` 2 → 1. The last one is `lucide-react` in `src/constants/nav-item-list.ts`.
- The language switch keeps the query of the address.
- The footer of the landing page for a visitor only: the condition stays and has a test (`AppFrame.test.tsx`).
- `NavigationLink` has no user left, but its file stays: `.claude/rules/next-navigation.md` names it, and `pnpm ai:check` fails on a dead path. The two go away in one change that the owner approves, because `.claude/` is a risky path.
- Left for 09d: §1 of the architecture document puts the tool config into the app, and §6 and the contour allow `lucide-react` only in a `ui` segment, so the list of navigation items keeps the limit at 1. Either the config names its icons by a key, or §6 and the rule allow the tool config.

## Outcome of 09d (2026-12-26): the thin app

- `apps/money-tracker/src` holds the route files with their tests, `proxy.ts`, `i18n/request.ts`, `tool.config.ts`, the namespace → file map with the loader of the messages, and `global.d.ts`. Six dependencies that no file of the app imports are gone from its `package.json`.
- The tool config names an icon by a key, and `app-frame` maps the keys to the icons of `lucide-react` in its `ui` segment. The config is plain data without `'use client'`. The app has no architecture limit any more (`ui-vendors` 1 → 0).
- `error.tsx` shows `ErrorScreen` inside the frame, in both locales, with a retry, and reports through the `ErrorReporter` port (T-151). Not covered: an error of the root layout itself.
- DEBT-06 #27: every page has a title of its own and one `h1`; the import preview and result skip no level. The skips that are left are DEBT-06 #29.
- DEBT-07 #8: re-checked with a build of the image.
- `NavigationLink` is deleted, with its line in `.claude/rules/next-navigation.md`.

**Acceptance criteria**

| Criterion | Evidence |
|---|---|
| `packages/shell` is deleted | since PR A; `packages/next-shared` since ARCH-05 |
| `apps/money-tracker/src` holds only route files, the two entries and config | the first item above |
| Redirects, locale switching and auth gating in the running app | the specs `auth`, `expired-session`, `onboarding` and `locale` on the production build; status codes and redirects of unknown and protected addresses equal to `main` |
| e2e and visual QA in both themes, with the mobile drawer | 153 e2e tests; every route on desktop and mobile in both themes equal to `main`, and the import preview, the import result, the collapsed sidebar and the open drawer too |

**What ARCH-10 has to move before it flips the app to `app`.** With the type `app` the contour reports 41 imports and 5 declared dependencies (`core`, `entities`, `features`, `lib`, `port-fakes`). None is a simple move: they are the reads and parsers that a page needs before it can redirect, so ARCH-10 has to decide where such a read lives (for example a route loader in `app-shell`).

| Route | Reaches below `surfaces` for |
|---|---|
| `layout.tsx` | `fetchProfile` |
| `/`, `/onboarding` | `fetchProfile`; `redirect`; `/onboarding` also `resolveOnboardingStep` |
| `/categories/new`, `/categories/[id]/edit` | `fetchCategoryList`; `redirect` |
| `/dashboard` | `resolveDashboardSearchParams` |
| `/transactions`, `/transactions/by-category`, `/transactions/by-category/[categoryId]` | `normalizeSearchParam`, `resolveDefaultPeriod`, `fetchCategoryList`, the parsers of the search params |
| `/transactions/new`, `/transactions/[id]/edit` | `fetchCategoryList`, `parseTransactionViewParams`, `fetchTransaction`, `parseListQuery`; `redirect` |
| `failed-reads.test.tsx`, `page.test.tsx` | `core`, `entities`, `features`, `lib`, `port-fakes` |
