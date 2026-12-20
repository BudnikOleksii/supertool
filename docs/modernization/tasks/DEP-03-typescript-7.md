---
id: DEP-03
title: TypeScript 7 (spike Nest decorator metadata first)
workstream: WS2
status: done
depends_on: [DEP-01]
touches: [packages/typescript-config/, "**/tsconfig*.json", pnpm-workspace.yaml]
size: M
human_gate: true
---
## Goal
Move to TypeScript 7 (the native compiler) wherever it works, without breaking NestJS DI.

## Context
- pdfaid runs TS 7.0.2 and type-checks with `tsrs`/`tsgo`. See its root `package.json`.
- CLAUDE.md, NestJS DI section: there is an explicit `@Inject` on every constructor parameter, and `import type` is never used for injectables.
- Decision O-09.

## Steps
1. **Spike (timebox: 2 hours).** Find out whether TS 7 supports `experimentalDecorators` and `emitDecoratorMetadata` for `nest build`. Try `apps/api` on a branch: run `nest build` + the integration tests. Check that `strict`, `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` behave the same.
2. **Report** the findings and ask the human to close O-09. The two options are TS 7 everywhere, or TS 7 for the frontend and packages while `apps/api` stays on 6.x until support arrives.
3. **Upgrade** according to the decision. The catalog may then need two TypeScript entries; pnpm named catalogs can hold them.

## Acceptance criteria
- `pnpm type-check --force` and `pnpm build` are green.
- The API boots and its integration tests pass.
- Type-check time before and after is recorded in the PR.

## Verification
`pnpm type-check && pnpm build && pnpm --filter api test`, plus the integration tests (Testcontainers).

## Outcome

- **Decision T-61** (closes O-09, owner 2026-12-20 after the spike): TypeScript **7.1.2** everywhere except `apps/api` and `packages/shared`, which stay on **6.0.3** through the named pnpm catalog `nest-ts6` (`"typescript": "catalog:nest-ts6"`). `nest build` (tsc and swc builders) fails on TS 7, the `@nestjs/swagger` CLI plugin cannot run on TS 7 (without it `openapi.json` loses the class-validator constraints), and `@hey-api/openapi-ts` crashes on TS 7.
- **Release age.** 7.1.2 (published 2026-12-17T21:07Z) is the newest stable. It was installed about 45 minutes short of 3 days old: a one-time owner exception to the 3-day rule for `typescript@7.1.2`, 2026-12-20; the spike had verified this exact version end to end.
- **`tsc` per package** (`pnpm --filter <pkg> exec tsc -v`): api 6.0.3, shared 6.0.3; root, money-tracker, ui, storybook, widgets, shell, next-shared, e2e 7.1.2.
- **One tsconfig change:** `apps/storybook/tsconfig.json` sets `declaration: false` and `declarationMap: false`. Under the `declaration: true` inherited from `base.json`, TS 7 reports 5× TS2883 on the Storybook `meta` objects; Storybook never emits declarations. No other tsconfig change, no new `@ts-expect-error`.
- **Proofs:** `pnpm type-check --force` (0 errors), `pnpm build --force` and `pnpm test --force` green (api 430 tests incl. the Testcontainers integration specs, money-tracker 362, ui 77, and the rest). `apps/api/openapi.json` is byte-identical to main's (sha1 `2a58346c…`), and `generate:client` leaves `packages/shared/src/generated/` unchanged. The Next build still fails on an injected type error (local probe, not committed). The lockfile diff only holds the TypeScript change: `typescript@7.1.2` + its `@typescript/typescript-<platform>` binaries and the peers re-resolved against it.
- **Type-check timings** (2 runs each, `.next` removed before each run):

  | | main (TS 6.0.3) | TS 7 split |
  |---|---|---|
  | `pnpm type-check --force` wall (includes the dependency builds) | 16.8 s / 18.4 s | 8.4 s / 8.4 s |
  | money-tracker | 4.72 s / 4.70 s | 0.97 s / 0.95 s |
  | storybook | 3.72 s / 3.74 s | 0.78 s / 0.78 s |
  | ui | 2.49 s / 2.48 s | 0.77 s / 0.77 s |
  | widgets | 2.18 s / 2.37 s | 0.64 s / 0.63 s |
  | shell | 2.07 s / 1.94 s | 0.58 s / 0.59 s |
  | api (stays 6.0.3) | 2.31 s / 2.30 s | 2.23 s / 2.19 s |
  | shared (stays 6.0.3) | 1.07 s / 1.04 s | 0.99 s / 0.99 s |

## Follow-ups

- **Revisit T-61** when nest-cli PR #3554 has shipped AND a plan for swagger without the CLI plugin is verified by an `openapi.json` diff AND hey-api supports TS 7. Then `apps/api` and `packages/shared` move to the default catalog and `nest-ts6` is deleted.
- **Dependabot and `nest-ts6`.** Done in a follow-up PR: `.github/dependabot.yml` ignores TypeScript majors (an ignore cannot target one catalog entry), so the `nest-ts6` entry is never offered TS 7; minors and patches of both entries still flow.
- **Stale `.next/types` breaks money-tracker type-check** (also on main, TS 6): after a local `next build`, `.next/types/validator.ts` imports `./routes.js` and `tsc` reports TS2307. CI is unaffected (clean checkout). Not caused by this card.
- Peer warnings: none for TypeScript; the existing `sass` 2 peer warnings (next, vite) are unchanged.
