---
id: DEP-03
title: TypeScript 7 (spike Nest decorator metadata first)
workstream: WS2
status: todo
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
