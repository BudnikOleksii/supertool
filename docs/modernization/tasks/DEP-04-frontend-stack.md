---
id: DEP-04
title: Frontend stack — Next, React, next-intl, zod, RHF + resolvers 7, sass 2, misc
workstream: WS2
status: todo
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
