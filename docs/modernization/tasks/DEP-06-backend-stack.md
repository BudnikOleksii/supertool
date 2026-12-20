---
id: DEP-06
title: Backend stack — NestJS 12, nestjs-pino 5, helmet 9, better-auth 1.7, drizzle, unplugin-swc 2
workstream: WS2
status: todo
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
