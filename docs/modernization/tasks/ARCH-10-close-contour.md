---
id: ARCH-10
title: Wave 6 — close the contour
workstream: WS3
status: done
issue: 236
depends_on: [ARCH-09]
touches: [packages/lint-config/architecture-limits.json, packages/lint-config/, AGENTS.md, "packages/*/AGENTS.md", docs/architecture/]
size: M
human_gate: false
---
## Goal
The target architecture is the only architecture. Nothing legacy, no suppressions, no rules about old conventions.

## Scope
- **Limits.** `packages/lint-config/architecture-limits.json` is empty (`{}`, T-62). Remove the legacy package types from the boundaries map. Flip `apps/money-tracker` from `legacy-app` to `app`, so it may import only `surfaces`, `app-shell` and `config`.
- **Agent rules.** Remove the "legacy code / two conventions" text from every `AGENTS.md` (pdfaid wave 29).
- **Pattern authority.** `docs/architecture/target-architecture.md` describes what exists, with no "planned" sections left. The old architecture doc lives only in `docs/history`. Remove the "as-built reference" mention of the archived doc from the pattern-authority pointer in `CLAUDE.md` / `AGENTS.md`.
- **Debt tables.** Every "Debt by slice" table is empty.
- **Measure.** Run AI-05 `ai:check` and lower the budget threshold if the context shrank.

## Acceptance criteria
- `pnpm lint:arch:summary` reports that no violations are counted and the limits file is empty.
- Fixtures, all gates and e2e are green.

## Outcome (2026-12-26)

- **The app is typed `app`.** What a page reads, parses or redirects on is a page loader in `packages/app-shell/src/page-loaders/` (T-152). `apps/money-tracker` declares `surfaces`, `app-shell` and `config` only; `core`, `entities`, `features`, `lib`, `port-fakes` and the list in `transpilePackages` are gone.
- **Boundaries map.** The type `legacy-app` is deleted. The fixtures prove `app` instead: an import of each layer below, an import of the port fakes in a test, a declared feature and a declared fake are rejected; a page loader and the three allowed dependencies pass.
- **Limits.** `architecture-limits.json` is `{}`. The last 14 violations were not in the app:

| Where | Count | Fix |
|---|---|---|
| `transactions-import.service.ts` → `src/database/seeds/` | 6 | The pure rules moved to `src/shared/transaction-import/` |
| `analytics.service.ts` and its spec → `UsersRepository` | 2 | `UsersService.findDefaultCurrency` |
| `transaction-categories.service.ts` → `DatabaseExecutor` | 1 | `runInTransaction` hands over a repository bound to the transaction |
| `src/auth/auth.ts` → `drizzle-orm/node-postgres` | 1 | `createDatabase(pool)` in `src/database/` |
| Four stories without `FC` | 4 | Typed as `FC<Props>` |

- **Debt by slice.** The table is deleted. It had one row that was not `none`: how a host links to `transaction-form`. That is a rule for every new host and not a debt, so it is in "Rules" of `packages/features/AGENTS.md`; nothing had to go to a DEBT card.
- **`slice-migration`.** The skill is deleted. Slots, server actions, message keys and the traps are in `docs/ai/knowledge/feature-slices.md`.
- **Agent rules.** No text about old conventions or a planned structure is left in the `AGENTS.md` files and in the architecture document. The budget of `ai:check` went from 17600 to 17100 bytes.
- **Left as it is.** `resolveReadFailure` of `app-shell` has no user any more; its file and test stay with a trigger in DEBT-05 #39. The page of `error.tsx` has no browser test: a page throws only on a broken answer of the API, the read runs on the server where Playwright cannot replace it, and a route or a hook for it would be test code in production. A proxy between the app and the API inside the e2e harness would do it; that is a change of the harness for every spec (DEBT-05 #40). `global-error.tsx` has a trigger in T-151.
