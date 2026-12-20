---
id: ARCH-09
title: Wave 5 — widgets (app-frame), 7 surfaces, app-shell; thin apps/money-tracker
workstream: WS3
status: todo
depends_on: [ARCH-08]
touches: [packages/widgets/ (new layer), packages/surfaces/, packages/app-shell/, packages/shell/, packages/next-shared/, apps/money-tracker/]
size: L
human_gate: false
---
## Goal
Compose the screens from slices, move the frame (providers, proxy, i18n mechanics, guards, layout chrome) into `app-shell` and `widgets`, and leave `apps/money-tracker` as route files + tool config + messages.

## Context
- `docs/architecture/target-architecture.md` §4 (widget admission criteria, the `app-frame` slice, the 7 surfaces and their public entries), §5 (composition roots), §7, §10 (contexts), §11 (i18n mechanics), §15.
- Decisions: T-40, T-43, T-49, T-53. Open: **O-15** — which capability specifies `app-frame` behaviour; `09a` asks the human before writing a baseline spec for the frame.
- `_sources/arch-2-approach.md` sections on `widgets/*`, `surfaces/*`, `app-shell`, `apps/*`
- `_sources/arch-3-migration-plan.md` waves 19–23, 26, 28
- Memories: `shell-sidebar-layout-decision`, `verify-middleware-redirect-changes-live`

## Sub-tasks
- **09a — widgets.** Create the new `@supertool/widgets` layer with one slice, `app-frame`: everything in `packages/shell` (app shell, top bar, sidebar and mobile drawer, tool nav, user menu with theme and locale switchers). `SidebarContext` becomes a private strict context of the slice (T-53). The legacy `packages/widgets` was deleted by the ARCH-08 `auth` unit, so the name is free; delete `packages/shell`.
- **09b — surfaces.** One unit per surface, in parallel: `landing`, `auth`, `onboarding`, `dashboard`, `transactions`, `categories`, `settings`. Each has one public `ui` entry per route (§4). Surfaces contain only `ui/` and `lib/`, hold no state, call no port and fill the slots of the slices they compose. Route `page.tsx` files get the ports and bound actions and render the surface entry.
- **09c — app-shell.**
  - Move here: the provider tree and document shell (from `layout.tsx`), the frame composition (`AppShellSection.tsx`), the proxy factory (auth gating + next-intl, from `proxy.ts`), the next-intl request-config factory and its utilities, the route guard `requireOnboardedProfile`.
  - The composition roots and `server-actions/` already exist from ARCH-05 and ARCH-08.
  - Delete `packages/next-shared`.
- **09d — thin app.** `apps/money-tracker` is left with route files, the `proxy.ts` and `i18n/request.ts` entries, `tool.config.ts`, messages, the namespace → file map and the Next config, nothing else.

## Acceptance criteria
- `packages/shell` and `packages/next-shared` are deleted.
- `apps/money-tracker/src` holds only `app/**` route files, the two framework entries and config.
- Redirects, locale switching and auth gating are verified in the running app.
- e2e and visual QA pass in both themes, including the mobile drawer.
