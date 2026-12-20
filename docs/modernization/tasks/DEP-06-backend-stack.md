---
id: DEP-06
title: Backend stack — NestJS 12, nestjs-pino 5, helmet 9, better-auth 1.7, drizzle, unplugin-swc 2
workstream: WS2
status: done
depends_on: [DEP-01]
touches: [apps/api/, pnpm-workspace.yaml]
size: L
human_gate: false
---
## Goal
Bring every API dependency to its newest stable version. The API contract stays the same.

## Context
- CLAUDE.md, NestJS DI section; memory `nest-di-explicit-inject`
- Memory `ci-testcontainers-teardown-57p01-flake`: a failure from that flake means re-run, don't debug.
- The `client-drift` CI job: the OpenAPI output must not change unintentionally.

## Scope
- **@nestjs/\*** 11 → 12 (common, core, platform-express, testing, swagger, cli, schematics). Follow the official migration guide.
- **Other bumps:** nestjs-pino 4 → 5, helmet 8 → 9, unplugin-swc 1 → 2, @swc/core.
- **better-auth** → newest 1.x, in all 3 manifests through the catalog. Check the session cookie format and the trusted-origins config; auth is pinned to `:3000`.
- **drizzle-orm / drizzle-kit** → newest stable (0.45.x and 0.31.x). **Do not** move to the 1.0 beta.
- **Other bumps:** pg, pino, class-validator, class-transformer, testcontainers (if the API owns it).

## Acceptance criteria
- Unit and integration tests are green. Re-run them once if the only failure is 57P01.
- `openapi.json` is unchanged. If it changes, the diff is explained and the client is regenerated in the same PR.
- `pnpm compose:up` works. Sign-in, a transaction CRUD round-trip and the analytics endpoints work from the UI.

## Verification
`pnpm --filter api test`, the integration tests, `pnpm --filter api build`, `pnpm --filter @supertool/shared generate:client`, `git diff --exit-code packages/shared/src/generated`.

## Result (2026-12-20)
Versions were taken from the registry on 2026-12-20 (newest stable that passes the 24 h release-age policy), not from this card.

| Package | From | To |
|---|---|---|
| @nestjs/common, core, platform-express, testing | 11.1.26 | 12.7.3 |
| @nestjs/swagger | 11.4.4 | 12.1.3 |
| @nestjs/cli | 11.0.23 | 12.0.15 |
| @nestjs/schematics | 11.1.0 | 12.0.17 |
| nestjs-pino | 4.6.1 | 5.3.2 |
| @thallesp/nestjs-better-auth | 2.6.1 | 2.8.1 |
| helmet | 8.2.0 | 9.0.0 |
| pino | 10.3.1 | 10.4.0 |
| @swc/core | 1.15.41 | 1.16.31 |
| unplugin-swc | 1.5.9 | 2.0.0 |
| better-auth (catalog) | 1.6.15 | 1.7.31 |
| drizzle-orm | 0.45.2 | 0.45.4 |
| drizzle-kit | 0.31.10 | 0.31.11 |
| pg (catalog) | 8.21.0 | 8.23.1 |
| @types/pg (catalog) | 8.20.0 | 8.23.1 |
| compression | 1.8.1 | 1.8.2 |
| csv-parse | 7.0.1 | 7.0.3 |
| @types/multer | 2.2.0 | 2.3.0 |

Already newest stable, unchanged: class-validator 0.15.1, class-transformer 0.5.1, pino-http 11.0.0, decimal.js 10.6.0, reflect-metadata 0.2.2, rxjs 7.8.2, uuidv7 1.2.1, @types/compression 1.8.1.

Left for other cards: testcontainers and vitest (DEP-07), typescript (DEP-03), oxlint (DEP-02), zod (DEP-04). @swc/core 1.16.32 was published on 2026-12-20 and is younger than the release-age policy allows, so 1.16.31 is pinned.

- No source file changed: the upgrade is manifests and the lockfile only.
- `apps/api/openapi.json` (a git-ignored build output) differs from the pre-upgrade output in 31 lines, all from @nestjs/swagger 12: the four `sortBy` / `sortOrder` query parameters now carry the `default` that the DTO already declared (the `$ref` is wrapped in `allOf` to hold it), and `ErrorResponseDto.details` gains `additionalProperties: true`. The generated client is byte-identical.
- better-auth 1.7.31: the core tables, the cookie name `better-auth.session_token` and its HMAC-SHA256 signing are the same as in 1.6.15. No migration and no change under `apps/api/src/auth/`.
- The acceptance criterion "`pnpm compose:up` works, UI round-trip" was proven another way: the ARCH-03 e2e suite (77 passed, 2 `fixme`) ran against the upgraded API, and the API image was built and started against a throwaway Postgres (health, migrate-on-boot, seed, operator sign-in). The full default compose stack was not started.

## Follow-ups
- **Duplicate-email sign-up (app bug, not fixed here).** On better-auth 1.7.31 the API answers the second sign-up with HTTP 422 and `code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"`. The frontend map in `packages/widgets/src/auth/get-auth-error-message-key.ts` only knows `USER_ALREADY_EXISTS`, which explains the generic error behind the `fixme` in `auth.spec.ts`.
- **DEBT-07 item 4 re-checked.** drizzle-kit 0.31.11 still ships `bin.cjs` at the package root (`"bin": {"drizzle-kit": "./bin.cjs"}`); `db:migrate` applied all 8 migrations to an empty Postgres through that path. Re-check again on the next drizzle-kit upgrade, in particular on the move to 1.0.
- `pnpm install` now warns that the `allowBuilds` entries `@prisma/client` and `better-sqlite3` match no dependency (better-auth 1.7 no longer pulls them in). They are deny entries and were left in place; DEP-08 or DEBT-07 can decide whether to drop them.
- @nestjs/swagger 12 emits `default` for enum query parameters. If the generator is ever configured to read defaults, the client will start to show them.
- drizzle 1.0 is at `rc.6`; the move needs its own card when it is stable.
- @thallesp/nestjs-better-auth 3.0 is at `rc.4` (drops the custom body parser, renames decorators); it needs its own card when it is stable.
