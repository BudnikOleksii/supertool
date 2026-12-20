---
id: DEP-12
title: Explicit @ApiProperty on API DTOs instead of the @nestjs/swagger CLI plugin (removes a TS 7 blocker)
workstream: WS2
status: todo
depends_on: [DEP-03]
touches: [apps/api/src/**/dto/, apps/api/nest-cli.json, apps/api/openapi.json (generated), packages/shared/src/generated/]
size: M
human_gate: false
---
## Goal
The OpenAPI contract is described explicitly in code, not derived by a compiler plugin. `openapi.json` stays byte-identical, and the API no longer needs the `@nestjs/swagger` CLI plugin, which cannot run on TypeScript 7.

## Context
- The DEP-03 spike (2026-12-20) found three independent blockers for TypeScript 7 in `apps/api` and `packages/shared` (decision T-61):
  1. `nest build` needs the classic TypeScript API (nest-cli #3479, PR #3554).
  2. **The `@nestjs/swagger` CLI plugin is a TypeScript transformer, and TS 7 has no transformer support.** nest-cli PR #3554 states the plugin will still error after it lands. Without the plugin, `openapi.json` loses the class-validator constraints (`minLength`/`maxLength`, `minimum`/`maximum`, `uniqueItems`, `additionalProperties`) and two `string` properties become `object` (34 diff lines), which the `client-drift` gate rejects.
  3. `@hey-api/openapi-ts` (client generation in `packages/shared`) crashes on TS 7.
- This card removes blocker 2. It is useful on its own: the contract becomes explicit and reviewable at the DTO, instead of being inferred from types and comments by a build step.
- The plugin is configured in `apps/api/nest-cli.json` (`classValidatorShim: true`, `introspectComments: true`). About 25 DTO files use class-validator.

## Scope
- Write explicit `@ApiProperty` / `@ApiPropertyOptional` (type, format, enum, nullable, required, constraints, description, example where the plugin produced them) on every DTO and response class the plugin covered today.
- Remove the `@nestjs/swagger` plugin entry from `apps/api/nest-cli.json`.
- Keep `openapi.json` **byte-identical** to the plugin-generated one. If exact parity is impossible for a property, list each difference in the PR and get the owner's approval before merging.
- Keep the generated client in `packages/shared/src/generated/` unchanged (`client-drift` green).
- Add a test or CI check that fails when a DTO property has a class-validator constraint without a matching OpenAPI constraint, so the two cannot drift apart silently. Decide the cheapest reliable form (a unit test over the generated document, or a lint rule) and record the choice.

## Out of scope
- Moving the API or `packages/shared` to TypeScript 7 (T-61 revisit trigger).
- Changing the API contract or the client generator.
- Money stays a string end-to-end (hard rule 1): every amount property stays `type: string` in the document.

## Acceptance criteria
- `apps/api/nest-cli.json` has no `@nestjs/swagger` plugin.
- `openapi.json` and `packages/shared/src/generated/` are unchanged, shown with a diff against `main`.
- The drift check exists and is shown failing on a deliberate mismatch.
- `pnpm type-check --force`, `pnpm build --force`, `pnpm test --force` and the API integration tests are green.

## Verification
Build `openapi.json` on `main` and on the branch and `diff` them; `pnpm build --force` (runs `generate:client`) and `git diff --exit-code packages/shared/src/generated/`; gates with `--force`.

## Follow-ups
- After this card and nest-cli #3554 (or a build without `nest build`) and hey-api TS 7 support, revisit T-61: move `apps/api` and `packages/shared` to TypeScript 7.
