---
id: ARCH-09
title: Wave 5 — widgets, surfaces, app-shell; thin apps/money-tracker
workstream: WS3
status: todo
depends_on: [ARCH-08]
touches: [packages/widgets/ (new layer), packages/surfaces/, packages/app-shell/, packages/shell/, packages/next-shared/, apps/money-tracker/]
size: L
human_gate: false
---
## Goal
Compose the screens from slices, move the frame (providers, proxy, i18n mechanics, layout chrome) into `app-shell` and `widgets`, and leave `apps/money-tracker` as route files + tool config + messages.

## Context
- ARCH-01 doc → widgets, surfaces, app-shell, apps
- `_sources/arch-2-approach.md` sections on `widgets/*`, `surfaces/*`, `app-shell`, `apps/*`
- `_sources/arch-3-migration-plan.md` waves 19–23, 26, 28
- Memories: `shell-sidebar-layout-decision`, `verify-middleware-redirect-changes-live`

## Sub-tasks
- **09-widgets.** Create the new `@supertool/widgets` layer and move the app sidebar/drawer, the user menu (theme and locale switchers inside) and any other block used by several surfaces. The old `packages/widgets` was dissolved in ARCH-05/08, so name collisions are resolved by then. If any is left, use an explicit legacy list, as pdfaid does.
- **09-surfaces.** One surface per screen, in parallel. Surfaces may contain only `ui/` and `lib/` and must not hold state. Route `page.tsx` files import the surface.
- **09-app-shell.**
  - Move here: the provider tree, `proxy.ts` logic (auth gating + next-intl), i18n request config, and theme bootstrap.
  - Dissolve `packages/shell` and `packages/next-shared`.
- **09-thin-app.** `apps/money-tracker` is left with route files, `tool.config.ts`, messages and the Next config, nothing else.

## Acceptance criteria
- `packages/shell` and `packages/next-shared` are deleted.
- `apps/money-tracker/src` holds only `app/**` route files and config.
- Redirects, locale switching and auth gating are verified in the running app.
- e2e and visual QA pass in both themes, including the mobile drawer.
