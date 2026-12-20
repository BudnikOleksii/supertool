---
id: DEP-04
title: Frontend stack — Next, React, next-intl, zod, RHF + resolvers 7, sass 2, misc
workstream: WS2
status: done
depends_on: [DEP-01, ARCH-03]
touches: [apps/money-tracker/, packages/ui/, packages/shell/, packages/widgets/, packages/next-shared/, packages/shared/, pnpm-workspace.yaml]
size: L
human_gate: false
---
## Goal
Bring every frontend runtime dependency to its newest stable version, with no visual or behavioural regressions.

## Context
- `workstreams/ws2-deps.md` → Risks
- The ARCH-03 e2e suite and visual baselines are the safety net.
- Memories: `next-standalone-rewrite-buildtime`, `verify-middleware-redirect-changes-live`, `next-app-vitest-jsx-preserve`

## Scope
- **next** 16.2 → newest 16.x (already 16.5.3 since BUG-01, which needed the React ping fix vendored from 16.3.0; re-check that it is still the newest), and **react/react-dom** → newest 19.x. Read the Next release notes for `proxy.ts`, caching and `use cache` changes.
- **next-intl** → newest 4.x. Re-verify locale redirects live: changes to middleware and proxy redirects need a check in the running app.
- **zod** → newest 4.x, **react-hook-form** → newest, **@hookform/resolvers** 5 → 7 (breaking). Update every form.
- **sass** 1.100 → 2.x (breaking: `@import` and global built-ins are removed). Migrate the token SCSS to `@use`/`@forward`.
- **Everything else:** lucide-react, recharts, better-auth client (in the frontend manifests), @types/react.
- **Radix: do not touch.** DEP-09 replaces it.

## Acceptance criteria
- All gates are green. `pnpm build` produces a working standalone build.
- The e2e suite is green, and the visual baselines match (diffs below threshold, or each diff is explained).
- Visual QA is done in both themes, including open states (dialogs, menus, pickers).
- Locale switch and auth redirects are verified in the running app.

## Verification
Gates with `--force`, then `pnpm test:e2e`, then playwright-cli screenshots in both themes.

## Result
Versions are the newest stable releases that were at least 24 hours old on 2026-12-20.

| Package | Before | After |
|---|---|---|
| next | 16.5.3 | 16.5.3 (still newest; keeps the React ping fix from BUG-01) |
| react, react-dom | 19.2.7 | 19.3.1 |
| @types/react | 19.2.17 | 19.3.4 |
| @types/react-dom | 19.2.3 | 19.3.0 |
| next-intl | 4.13.0 | 4.17.4 |
| zod (catalog, shared with the API) | 4.4.3 | 4.6.7 |
| react-hook-form | 7.78.0 | 7.94.0 |
| @hookform/resolvers | 5.4.0 | 7.0.22 (7.0.23 and 7.0.24 are younger than 24 h) |
| sass | 1.100.0 | 2.2.0 |
| lucide-react | 1.18.0 | 1.94.0 |
| recharts | 3.8.1 | 3.11.3 |
| sonner | 2.0.7 | 2.0.8 |

Already newest, unchanged: better-auth 1.7.31, next-themes 0.4.6, clsx 2.1.1, deepmerge 4.3.1. Left for other cards: Radix (DEP-09), Storybook, Vite and @fontsource/poppins (DEP-05).

- The app router runs the React that Next vendors (`19.3.0-canary-89d7b2b4-20261123` in next 16.5.3). The `react` / `react-dom` packages serve the tests, the workspace packages and the peer ranges.
- @hookform/resolvers 6 and 7 only break the effect-ts and typebox resolvers. `zodResolver` keeps its signature, so all eight forms compile and behave the same without a code change.
- sass 2 removes the legacy JS API, `/` division and the global colour functions. The token SCSS already used `@use` with namespaced members and no global built-ins, so nothing needed to change. Every SCSS file compiles to the same CSS under 1.100.0 and 2.2.0, except for whitespace in `Card.module.scss` (`grid-row: 1/3` becomes `1 / 3`, the same value). next 16.5.3 and vite still declare `sass ^1` as a peer, so `pnpm install` reports an unmet peer. The Next standalone build, `next dev`, the Storybook build and the component tests all run clean on 2.2.0.
- next-intl 4.14 to 4.17 has no breaking change for this app (4.17 changes the build tooling; nothing imports `next-intl/dist/types`).
- Visual QA: `next dev` on :3000 against a seeded Postgres. 51 screenshots per side (both themes, desktop and Pixel 7) were taken on main's and on this branch's dependencies, then pixel-diffed. Open states covered: the cascading category picker (both levels), the user menu, the type select, the category filter picker, the delete alert dialog, the language select, the mobile drawer and form validation errors. Thirty pairs are identical. The rest differ in two places only: the lucide `CalendarDays` glyph (the "By date" nav icon, redrawn upstream, about 225 px) and a one-pixel shift of the bar edges in the recharts "Income vs. expense trend" chart (below the fold, outside the viewport baselines).
- Behaviour on the running app matched main exactly. Signed out, `/dashboard`, `/transactions` and `/settings` go to `/sign-in`, and `/uk/dashboard` goes to `/uk/sign-in`. Sign-in lands on `/dashboard`. Signed in, `/` goes to `/dashboard` and `/uk` to `/uk/dashboard`. Switching the locale in the user menu goes from en to uk (`/uk/dashboard`, heading "Огляд") and back to `/dashboard`.

## Follow-ups
- **`next dev` writes `apps/money-tracker/AGENTS.md`** (next 16.5 `agentRules` / `experimental.agentUpgrade`; main has it too). It was deleted here and not committed. Decide whether to commit it, ignore it, or set `agentRules: false` and `experimental.agentUpgrade: false`.
- **sass peer range.** Drop the unmet-peer note once next and vite accept `sass ^2`. If the noise matters before then, a `peerDependencyRules.allowedVersions` entry can silence it.
- **recharts resolves `react-is@17.0.2`** (pulled in through another dependency). It works, but recharts suggests `react-is` matching the React major. Consider pinning `react-is` 19.x in `apps/money-tracker` when the chart is next touched.
- **Signed-in visit to `/sign-in` is not redirected** (on main too: `proxy.ts` treats it as public, and only `/` redirects). A product decision, not a regression.
- Once, `pnpm type-check --force` straight after `pnpm build --force` failed on `.next/types/validator.ts` ("Cannot find module './routes.js'"). It passed after `next typegen` and on a re-run and could not be reproduced. CI is not affected, because its type-check job does not build the app.
