---
id: DEP-12
title: Explicit @ApiProperty on API DTOs instead of the @nestjs/swagger CLI plugin (removes a TS 7 blocker)
workstream: WS2
status: done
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

## Outcome (2026-12-21)

**What the plugin had contributed.** Measured by building `openapi.json` on `main` with the plugin and again without it (34 diff lines, the same set the DEP-03 spike saw):

- class-validator constraints: `minimum`/`maximum` on `PaginationQueryDto.page` and `.limit`; `maxLength` on `FindTransactionsQueryDto.search`; `minLength`/`maxLength` on `UpdateUserDto.firstName`, `CreateCategoryDto.name`, `UpdateCategoryDto.name`; `maxLength` on `UpdateUserDto.lastName`; `uniqueItems` on `BulkDeleteTransactionsDto.idList`.
- types read from the TypeScript source: `string` for the nullable `UserResponseDto.firstName` and `.lastName` (decorator metadata alone gives `object`), and `additionalProperties: true` for `ErrorResponseDto.details`.
- nothing from `introspectComments` (no DTO or controller has a JSDoc comment) and nothing on controllers.

Nine DTO files got explicit options; the other 32 were already fully described. No new constant was needed: every bound already existed in `@supertool/shared` (`pagination`, `validation`, `transaction-search`, `transaction-bulk`, `analytics`) and is now read by both decorators.

**Owner decisions (2026-12-21).**

1. Descriptions live only in the decorator. No JSDoc on DTOs.
2. A constraint number comes from one named constant used by both the class-validator decorator and `@ApiProperty`. The two decorators stay separate; no combined or custom decorator. A constant that exists in `@supertool/shared` is reused; a constant the frontend also needs goes to `@supertool/shared`; an API-only one stays in `apps/api` next to its module.
3. The drift check is a unit test in `apps/api`, not a lint rule.

**Drift test.** `apps/api/src/shared/dtos/dto-openapi-drift.spec.ts` globs `src/**/*.dto.ts`, imports every file and takes every exported class, so a new DTO is covered with no list to maintain. For each property that has class-validator metadata it reads the `@ApiProperty` metadata and fails when:

- the property has no `@ApiProperty` at all (without the plugin it would be missing from the contract);
- `@IsOptional` and the documented `required` disagree;
- a validator has no equal OpenAPI keyword: `Min`/`Max` → `minimum`/`maximum`, `MinLength`/`MaxLength`/`Length` → `minLength`/`maxLength`, `ArrayMinSize`/`ArrayMaxSize`/`ArrayNotEmpty` → `minItems`/`maxItems`, `ArrayUnique` → `uniqueItems`, `IsDivisibleBy` → `multipleOf`, `IsIn` → `enum`, `IsEmail`/`IsUUID`/`IsUrl` → `format`.

Two fixture classes in the spec keep the checker itself honest (one aligned, one drifting four ways). Shown failing on a real DTO (`maxLength` removed from `UpdateUserDto.lastName`, then restored):

```
- []
+ [
+   "UpdateUserDto.lastName: maxLength expects maxLength=100 but @ApiProperty has maxLength=undefined",
+ ]
```

**Parity.** The generated client is unchanged (`git diff --exit-code origin/main -- packages/shared/src/generated/` exits 0). `openapi.json` is equal as JSON but **not byte-identical: one key-order difference, needs the owner's approval.** In `HealthResponseDto.status` and `.database` the plugin build writes `"enum"` before `"type"`; the explicit build writes `"type"` before `"enum"`. Values are the same. Cause: `@nestjs/swagger` 12.1.3 always stores the property type first (`createPropertyDecorator` builds `{ type, ...options }`), and only the plugin's metadata factory, merged in front of it, could put `enum` first. No public `@ApiProperty` option changes that order; the alternatives (a hand-written `_OPENAPI_METADATA_FACTORY`, or re-ordering the document after generation) would be hacks worse than the difference. `openapi.json` is gitignored, so there is no committed file to diff: the reference is a plugin build of `main` @ 84148ba.

## Follow-ups (from the work)

- `@Matches(CALENDAR_DATE_PATTERN)` / `@Matches(POSITIVE_AMOUNT_PATTERN)` have no `pattern` in the contract. The plugin never lifted them (it only reads regex literals, not identifiers), so adding `pattern` would change the contract and the generated client. The drift test therefore skips `Matches`. Decide whether the contract should carry the patterns; if yes, add `matches → pattern` to the test's map.
- The drift test sees only properties that have class-validator metadata. A response-class property with neither a validator nor `@ApiProperty` is silently absent from the contract (the plugin used to add it). Today all are decorated; a check for it needs the source (a lint rule or a TypeScript-AST test).
- `.claude/rules/nestjs-apis.md` still says "The `classValidatorShim` (nest-cli.json) lifts `@IsIn` into the spec". That sentence is now wrong; the rule should say that every constraint is written in `@ApiProperty` from the shared constant and that the drift spec enforces it. Not edited here (outside this card's scope).
- `HealthResponseDto.status`/`.database` are inline enums without `enumName`, against the rule in `nestjs-apis.md`. Naming them changes the contract.
