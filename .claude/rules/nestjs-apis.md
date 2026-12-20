---
paths:
  - apps/api/**
---

# NestJS API (`apps/api`)

Layering, the money type and the generated-client contract are hard rules 1–3 in the root `CLAUDE.md`; DB, API-shape, date and test-location conventions are in its Conventions section. This file holds the API details that live nowhere else.

## Structure

- One module per domain in `src/modules/<domain>/`: `<domain>.module.ts`, `.controller.ts`, `.service.ts`, `.repository.ts` and `dtos/`.
- Cross-module pieces live in `src/shared/{constants,decorators,dtos,filters,guards,validators}`; app wiring (env, OpenAPI, routing) in `src/app/`; schemas, migrations and seeds in `src/database/`; the better-auth instance in `src/auth/`.
- Input DTOs are classes validated with class-validator; response DTOs are classes carrying Swagger decorators.

## DTOs & the generated OpenAPI client

- The generated client (`packages/shared/src/generated/`) mirrors `apps/api/openapi.json` 1:1 and never imports app code. Whatever the Swagger decorators emit IS the client's type — design DTOs for the generated output, not just for runtime validation.
- Enum/union fields MUST set `enumName` on `@ApiProperty`/`@ApiPropertyOptional`. Without it the generator (`@hey-api/openapi-ts`) inlines the literal union at every occurrence — no reusable named type, and the request and response copies silently drift.
- Use the SAME `enumName` for the same concept on BOTH the request DTO (e.g. `UpdateUserDto.locale`) and the response DTO (e.g. `UserResponseDto.locale`). A field typed as an enum on input but bare `string` on output is a defect.
- `enumName` values come from the `OPENAPI_ENUM_NAME` const map (`src/shared/constants/openapi-enum-name.ts`) — never hardcode the string literal at the decorator. Add an entry there when introducing a new named schema.
- Enum VALUES have one source: the shared value list (`LOCALE_CODE_LIST`, `CURRENCY_CODE_LIST`) or, for DB-backed enums, the Drizzle `pgEnum` in `src/database/schemas/enums.ts`. Pass that list to `@IsIn(...)` and to `enum:`; derive the TS union with `(typeof roleEnum.enumValues)[number]`, spread where a list is needed (`[...roleEnum.enumValues]`), and export a named default (e.g. `DEFAULT_ROLE`) instead of repeating the literal in schemas, DTOs or auth config. The `classValidatorShim` (nest-cli.json) lifts `@IsIn` into the spec, but `enumName` must still be set explicitly to get a named type.
- Regenerate after changing any DTO or shared value list: `pnpm --filter @supertool/api build` (emits `openapi.json`), then `pnpm --filter @supertool/shared generate:client`. The generated `LocaleCode`/`CurrencyCode` are hey-api-owned types — named identically to the `@supertool/shared` constants' types but distinct (structurally compatible) declarations; at call sites prefer importing them from the generated module.

## Dependency injection

- Every constructor injection uses an explicit `@Inject(ClassNameOrToken)` decorator — never rely on `emitDecoratorMetadata` alone.
- Never use `import type` for an injectable (service, repository, Logger): tsc resurrects type-only imports referenced in decorator metadata, but SWC under Vitest erases them and emits `Object` paramtypes — DI then fails in specs and integration tests. With explicit `@Inject` the import is value-position usage, so the `typescript/consistent-type-imports` lint rule stays enabled and satisfied.
- Non-class providers use `Symbol` tokens: `DRIZZLE` and `PG_POOL` (`src/database/database.constants.ts`), `ENV` (`src/app/env.schema.ts`). Their TypeScript types may be `import type` since the token, not the type, drives resolution.

## Configuration & environment

- All environment variables flow through the single validated schema in `src/app/env.schema.ts` (zod `envSchema` + `parseEnv`, which throws a formatted error on failure). NEVER scatter hardcoded fallback literals (secrets, URLs, connection strings) in feature modules — add the var to `envSchema` and read it.
- Use a zod `.default()` ONLY for vars that are safe to default locally (`NODE_ENV`, `PORT`, `AUTH_RATE_LIMIT_DISABLED`, `SEED_OPERATOR_EMAIL`, `SEED_OPERATOR_NAME`). Secrets and connection strings (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `AUTH_TRUSTED_ORIGINS`, `SEED_OPERATOR_PASSWORD`) have NO default.
- Module-level singletons constructed outside Nest DI (e.g. the better-auth instance in `src/auth/auth.ts`) call `parseEnv()` directly rather than redeclaring their own fallbacks.
- Every env var must be listed in `apps/api/.env.example` (local-dev values; the gitignored `.env` carries real ones).

## Testing

- Vitest with SWC decorators. Write a co-located spec for each controller and service.
- Integration specs are named `<feature>.integration.spec.ts` and run against real Postgres through the Testcontainers helpers in `test/helpers/`. There is no separate e2e suite.
