# apps/api — NestJS API

The only backend: hosts better-auth, owns PostgreSQL through Drizzle, and emits the OpenAPI document from which the contract types in `packages/shared/core/src/api-contract/` and the client in `packages/adapters/backend-api/src/generated/` are built. Hard rules 1–3 of the root `AGENTS.md` (string money, the `BackendApi` port, repositories own the DB) bind every change here.

## Commands

```bash
pnpm --filter @supertool/api dev            # nest start --watch on :3001 (reads apps/api/.env when present)
pnpm --filter @supertool/api build          # nest build, then emits apps/api/openapi.json
pnpm --filter @supertool/api test           # unit specs + Testcontainers integration specs (needs Docker)
pnpm --filter @supertool/api db:generate    # drizzle-kit: write a migration from the schema files
pnpm --filter @supertool/api db:migrate     # apply migrations to DATABASE_URL
pnpm --filter @supertool/api db:seed        # build, then run the seed
pnpm --filter @supertool/api db:count-wrong-links  # build, then count the transactions linked to a wrong category (read only, prints counts)
pnpm generate:client                        # from the repo root: build the API, then regenerate the client
```

## Structure

- One module per domain in `src/modules/<domain>/`: `<domain>.module.ts`, `.controller.ts`, `.service.ts`, `.repository.ts` and `dtos/`. Controllers call services, services call repositories, and only repositories touch Drizzle.
- Cross-module pieces live in `src/shared/{constants,decorators,dtos,errors,filters,guards,pipes,transaction-import,transforms,validators}`. `transforms` holds the functions passed to class-transformer `@Transform` (`trimValue`); a DTO imports one from there instead of declaring its own.
- App wiring (env, OpenAPI, routing) is in `src/app/`; the better-auth instance is in `src/auth/`.
- Schemas, migrations, seeds and seed data are in `src/database/`.

## Architecture rules

The conventions below are machine-checked by the `api-boundaries/*` rules of the architecture contour (`pnpm lint:arch`, run by the pre-push hook and the CI job `arch-contour`; rows 30–34c of [target-architecture.md §14](../../docs/architecture/target-architecture.md#14-lint-rules-arch-02-and-arch-11), code in `packages/lint-config/rules/api-boundaries/`):

- `layer-direction`: controllers never import repositories, services never import controllers, `drizzle-orm` only in `*.repository.ts` and `src/database/`, and in `src/modules/` and `src/shared/` only repositories import `src/database/` (except `src/database/schemas/enums.ts`). Tests are exempt.
- `module-isolation`: `modules/<a>` imports from `modules/<b>` only its `*.module.ts` or a `*.service.ts` at the module root.
- `explicit-inject`: every constructor parameter of an `@Injectable` / `@Controller` has `@Inject(X)`, and an injected class is never an `import type` (see "Dependency injection").
- `money-string`: a money-named DTO property is never a number (a count named like money goes into the rule's `countPropertyList`).
- `shared-imports`: no `@supertool/*` import except `@supertool/core` and `@supertool/config` (T-44). Tests are not exempt. In a test, import a constant such as `NAME_MAX_LENGTH` from `@supertool/config` instead of reading it back from Swagger metadata.
- `openapi-enum-name`, `process-env`, `no-dto-jsdoc`: see "DTOs and the generated client" and "Configuration and environment". They do not see an enum without `enumName`, nor a fallback literal.

There are no violations and no limits (ARCH-10). How the code keeps to the rules where it is not obvious: a service that needs a transaction calls `runInTransaction` of its repository and gets a repository bound to that transaction, never the Drizzle executor (`transaction-categories.repository.ts`); a module that needs data of another one calls its service (`UsersService.findDefaultCurrency` in `analytics.service.ts`); the pure rules that the import and the boot seed share are in `src/shared/transaction-import/`; `createDatabase(pool)` in `src/database/` builds the client for `src/auth/auth.ts`.

## HTTP contract

- Routes are `/api/v1/...`; JSON is camelCase.
- Errors have the shape `{ statusCode, code, message, details? }` (`src/shared/dtos/error-response.dto.ts`, produced by `src/shared/filters/global-exception.filter.ts`).
- An exception without a code of its own gets one from its status: a 4xx that `STATUS_CODE_MAP` of the filter does not list carries `VALIDATION_ERROR` (413 and 415, for example), a 5xx carries `INTERNAL_ERROR`.
- A custom validator in `src/shared/validators` has a `defaultMessage` and a fixture in `validator-messages.spec.ts`; the spec fails without the fixture or with an empty message.
- Postgres cannot store or compare U+0000 in a text value. A text field of an input DTO, a query included, has `@IsNulFree()`, a list of texts `@IsNulFree({ each: true })`; `src/shared/dtos/dto-nul-character.spec.ts` fails without it. A field with a closed set of values (`IsIn`, `IsCalendarDate`, `IsInt`, `IsBoolean`) does not need it.
- better-auth creates a user through the hook `databaseHooks.user.create.before` in `src/auth/auth.ts`. For an HTTP sign-up it applies the name rules of `UpdateUserDto` (`src/auth/prepare-sign-up-names.ts`) and composes `name` from both names; a call without a request, such as `seedOperator`, is left as it is. A change of one set of rules changes the other: `sign-up-names.integration.spec.ts` compares them.
- An `:id` parameter is `@Param('id', NulFreePipe)`, and its endpoint has `@ApiBadRequestResponse({ type: ErrorResponseDto })`. No test notices a new one without them.
- An endpoint with a `@Body()`, a `@Query()` or an uploaded file has `@ApiBadRequestResponse({ type: ErrorResponseDto })`; `src/app/openapi.spec.ts` fails without it when the input is in the document the test builds. Nest leaves some input out, and the test stays green there: an uploaded file, a named `@Body('x')`, and a body typed as a plain `object` or imported with `import type`, each unless an `@ApiBody` describes it; and a query typed as a plain `object` or imported with `import type`.
- The 503 of `GET /api/v1/health` (the database is down) is not that error envelope: its body is `HealthResponseDto`, the same schema as the 200.
- Lists use offset pagination and return `{ data, meta }` (`src/shared/dtos/pagination-query.dto.ts`, `pagination-meta.dto.ts`).
- `DELETE` returns 204.

## Logging

- The request logger writes all headers of a request and its response, with `[Redacted]` as the value of `cookie`, `authorization` and `set-cookie` (`src/app/logger-options.ts`). A new header that carries a secret goes into that list.
- The redact paths match only the keys `req` and `res` of a log line. Never log headers, a cookie or a token under another key.
- No line holds a value of a failed query. Drizzle puts the values into the message and the stack of its error, and Postgres repeats them in `detail`, `where` and, for the class 22, in its message. The serializer `err` of `src/app/logger-options.ts` writes a copy without them (`src/shared/errors/build-loggable-error.ts`; the error itself does not change), with the fields of the Postgres error under `err.databaseError` when it is a cause. The hook `logMethod` does the same for the text that pino takes from an error, and the serializer `msg` cuts the values out of a text that repeats a failed query.
- Log an error only as `err` (`logger.error({ err: error }, 'text')`), never under another key. Never write `error.message` of a query into a text: the message of a class 22 error alone cannot be recognised. An entry file (`main.ts`, `seed.ts`) writes `buildFailureText(error)` to the error output. Build a new `pino` that can log an error with `buildLoggerOptions`.
- No logged URL holds the value of the parameter `search` (`src/app/redact-search-of-url.ts`): it is replaced in `req.url`, `req.query`, the `referer` header and `url`. Log a URL only as `req` or `url`.
- better-auth has two outputs, both cleaned in `src/auth/auth-logger.ts`: its logger, and `console.error('# SERVER_ERROR')` of `better-call`, which no option turns off. The hook `onAPIError.onError` runs before the second one and removes the values from the same error object.
- The lines of better-auth name the request from an `AsyncLocalStorage` (`src/auth/auth-request-context.ts`). The option `middleware` of `AuthModule` sets it for the paths of better-auth, `AuthGuard` for the session lookup. A new call of `auth.api` inside a request runs in `runWithAuthRequest` too.

## Database

- Tables and columns are snake_case; Drizzle maps them to camelCase.
- Primary keys are UUIDv7 generated in the app (`src/database/generate-id.ts`).
- One schema file per table in `src/database/schemas/`; DB-backed enums are in `src/database/schemas/enums.ts`.
- Money columns are `numeric(14,2)` and stay strings in JS. Sums are computed in SQL and cast to text (`src/modules/analytics/analytics.repository.ts`; to `numeric(38,2)`, wider than the column, because a total can exceed the largest amount) or with `decimal.js` (`src/shared/transaction-import/convert-amount.ts`), never with float arithmetic.
- `nullsNotDistinct()` exists on the `unique()` table-constraint builder, not on `uniqueIndex()`: write `unique('name').on(…).nullsNotDistinct()` (as in `schemas/transaction-categories.ts`); the `uniqueIndex` form throws at `db:generate`. The constraint still backs a unique index, so `onConflictDoNothing({ target: [...] })` works the same.
- The import and the boot seed resolve a main category by (name, type) and a subcategory by (parent, name, type), never by name only; the keys are in `src/shared/transaction-import/category-key.ts`, and the import preview compares by the same ones.
- The import, its preview and the boot seed check the rows of a file with one function, `parseImportRows` (`src/shared/transaction-import/parse-import-rows.ts`): it returns the records, whose amounts are strings, and an error per wrong field. The service of the import adds the row limit and reports the first 50 errors (`details.rowErrorList`) and the number of all errors, not of rows (`details.rowErrorCount`); the seed reports all of them. `runSeed` loads the file before it creates the operator, so a wrong row stops the start before the first write of the seed (the migrations have run by then). A new rule for a row goes into that function.
- The CSV export and the CSV import share the formula guard, `src/modules/transactions/csv-formula-guard.ts`: the export puts one `'` before a text that a spreadsheet would run, and `parseCsvRowList` takes one away from `Category` and `Subcategory`. A change of the rule changes both directions, and a file of an older export is read by the new rule. The JSON import and the boot seed read a text as it is, so the guard never goes into `parseImportRows`.
- The import, its preview and the boot seed recognise a row by `import_key` = `v2:<sha256 of the content>:<ordinal among the identical rows of the file>`; its position in the file does not count. `planImport` (`src/shared/transaction-import/plan-import.ts`) says which rows are known, and only the new ones are inserted and create categories. A key without `v2:` is an old one, a hash of the content and the position: a transaction that was edited or whose category was renamed before the migration `0008_content_import_keys` keeps it, so the import compares old keys too. It looks for them at the positions 0 to 2999, a constant of `build-import-key.ts` that does not follow `TRANSACTION_IMPORT_MAX_ROWS`. The content of a key is written twice, in `build-import-key.ts` and in that migration: a change of the TypeScript needs a new form of the key and a new migration.
- `seedTransactions` (the import and the boot seed) opens its own transaction and takes the lock of the user first (`src/database/run-with-user-import-lock.ts`), so two imports of one user run one after the other: give it a `Database`, never a transaction. The main pool ends every statement after 5 s, also one that waits for a lock, so the lock is asked for with a `lock_timeout` of 1 s and the whole transaction starts again until it gets the lock. Limit: every attempt holds a connection of the pool (10, with 2 s to get one), so dozens of imports of one user at once can still fail. The report is logged after the commit.
- The preview of an import returns a `previewToken`: a SHA-256 of the user, the bytes of the file and the values that the preview shows (`src/modules/transactions/build-preview-token.ts`); nothing is stored. An import with a token computes it again from what it did, after its writes and before the commit (`checkResult` of `seedTransactions`), and answers 409 and rolls back when the two differ. A category that is deleted while an import runs gives the same 409, with and without a token: `seedTransactions` throws `ImportCategoryMissingError` when it cannot find the category or Postgres refuses the row by a foreign key to `transaction_categories` (`src/database/check-is-missing-category.ts`), and the service of the import turns it into the conflict. Never compare before the writes: the lock of the user stops only other imports, not a request that creates a category or deletes a transaction. A new value in the preview goes into the token too.
- The next date of a recurring transaction is not stored: every read calculates it with `findNextRecurringDate` (`src/modules/recurring-transactions/find-next-recurring-date.ts`), the only file that knows the rhythm. It is the first date from the later of today and the day after `last_created_date`, and `null` for a paused one. The list therefore filters by the status in SQL, but sorts and cuts its page in the service.
- "Today" is `getDateInTimeZone` (`src/modules/recurring-transactions/get-date-in-time-zone.ts`) with `APP_TIME_ZONE` of the validated environment (T-157). The clock is read once per request and once per check of the background job, and the moment is passed on as `now`. Never take it from the local date of the process or from `getTodayDate` of `@supertool/core`.
- `runMigrations` and `runSeed` each hold the start lock (`src/database/run-with-start-lock.ts`), so two starts, or a start and `db:seed`, do not run them at the same moment. The lock belongs to its own connection: never call one inside the other, the inner call would wait for itself forever.
- `db:seed` is idempotent (it inserts only the rows that `planImport` does not know): it never removes rows created through the API. To get the seed state back on a local database (latest transaction 2025-02-03, busiest month 2024-12), run `TRUNCATE TABLE transactions;` and seed again.
- A `pg` pool that lives as long as the process gets `logPoolErrors` (`src/database/log-pool-errors.ts`): an `error` event without a listener ends the process when Postgres drops an idle connection. The main pool gets it in `database.module.ts`, the better-auth pool in `AuthDatabaseLifecycle`, where the logger exists. It also keeps a silent `error` listener on each client, because a connection that is lost while it is in use has no other one and would end the process too; the query of that client fails and its caller handles the error. The listener of the pool logs the error without the `client` that `pg-pool` attaches to it, and leaves the error object as it is. It runs in the async context of its registration, so that the line names no request: call `logPoolErrors` while the application starts, never inside a request.
- Change a schema file, then run `db:generate` and commit the generated migration from `src/database/migrations/`. The API applies pending migrations on boot (`src/database/prepare-database.ts`).

## Background job: due recurring transactions

`DueTransactionsScheduler` (`src/modules/recurring-transactions/due-transactions.scheduler.ts`) creates the transactions of the recurring transactions ("rules"). It is the only background job of the API, a timer in the process without `@nestjs/schedule` (T-158).

- **When.** The first check runs in `onApplicationBootstrap`, before the first request, and creates every missed date. The next one starts 60 seconds after the end of the last, so checks never overlap. `emit-openapi.ts` creates the application without initialising it, so nothing runs there: never start the work in a constructor or a provider factory.
- **The time is a parameter.** Only the scheduler and the request read the clock; `DueTransactionsService.createDueTransactions({ now, signal })` and `RecurringTransactionDatesService` get the moment.
- **Exactly once.** Each rule has one database transaction: lock its row with `FOR UPDATE`, calculate the dates from that row, insert the transactions, set `last_created_date`. The database, not the timer, makes a date unique, so two processes are safe. `POST /recurring-transactions` uses the same steps in the transaction that stores the rule.
- **`last_created_date`**: every date of the rule up to this one is closed, because its transaction was created (also when the user has changed or deleted it since) or because a change skipped it. `null` means none yet, and the dates then count from the day of `created_at` in `APP_TIME_ZONE`. It never goes back, and it is not in the API contract. Code that skips dates sets this column.
- **`last_date`** is the last date of the rule on or before `end_date`, `null` without an end date (`findLastRecurringDate`). It does not depend on today, so it is stored and SQL can read it. The repository writes it whenever it writes the schedule (`create`, `update`), and a check refuses a row whose `last_date` is missing or outside the range. A migration that changes the rhythm must fill it again.
- **The status** (`active`, `paused`, `finished`) has one home: the SQL expression `buildStatus(today)` in the repository, used in the answers, under the lock and in the filter of the list. It depends on today, so never store it and never calculate it in TypeScript. After a write, read the rule again instead of patching the row that was read before.
- **A pause and a resume** (`pauseRule` and `resumeRule`) are one database transaction: lock the rule, refuse a finished one, write, read the answer. `is_paused` = `true` gives a rule no due date and no next date, so the job, a change and a delete create nothing for it. A pause creates the due dates first, and is not stored when the rule is finished by this. A resume closes every date before today, as a change does, and then creates today when it is open.
- **A change and a delete** (`changeRule` and `deleteRules` of `RecurringTransactionDatesService`) are one database transaction: lock the rules `ORDER BY id`, create their due dates with the old values, then write. A change also closes every date before today, and then creates today with the new values when it is open. When a due transaction is refused, nothing is stored and the request answers 500.
- **Locks.** A database transaction that changes both rules and transactions takes the rules first, as the job does (`moveLinkedTransactions` of the categories).
- **Failure.** A failed rule is logged with its `ruleId` and tried again at the next check; the others go on. The error of drizzle and the `detail` of Postgres hold the amount and the note: log it only as `err`, whose serializer leaves them out (see "Logging").
- **Cache.** The analytics cache of the user is dropped after the database transaction. The cache is per process: with a second API process, one that took no part in the creation can show old numbers of the dashboard for up to five minutes.
- **Stop.** `beforeApplicationShutdown` clears the timer, aborts the signal and waits for the current rule; the pool ends later.
- **Tests.** A unit spec that starts `AppModule` overrides `DueTransactionsService`, or the job writes to the local database (`src/modules/health/health.client.spec.ts`).

## DTOs and the generated client

- The generated client mirrors `apps/api/openapi.json` 1:1 and never imports app code. Whatever the Swagger decorators emit IS the client's type: design DTOs for the generated output, not only for runtime validation.
- Input DTOs are classes validated with class-validator. Response DTOs are classes carrying Swagger decorators.
- There is no `@nestjs/swagger` CLI plugin: nothing reaches the contract unless a decorator says it. Every DTO property has an explicit `@ApiProperty` / `@ApiPropertyOptional`, and descriptions live only in the decorator (no JSDoc on DTOs).
- A constraint is written twice from ONE named constant: once in the class-validator decorator and once in `@ApiProperty` (`@MaxLength(NAME_MAX_LENGTH)` and `maxLength: NAME_MAX_LENGTH`). Reuse a constant from `@supertool/config/src/api-limits/`; a new one that the frontend also needs goes there, an API-only one stays next to its module. Do not combine the two decorators into a custom one.
- `src/shared/dtos/dto-openapi-drift.spec.ts` fails when a validated property has no `@ApiProperty`, when the validators and `required` disagree on whether it is optional, or when a validator (`Min`, `MaxLength`, `ArrayUnique`, `IsIn`, …) has no equal OpenAPI keyword. A property is optional with `@IsOptional`, or with a `@ValidateIf` that skips `undefined`; use the second form for an optional field that must reject `null`, because `@IsOptional` lets `null` through. It covers every `src/**/*.dto.ts` without a list. It does not see `@Matches`, nor a response property that has neither a validator nor `@ApiProperty`.
- Enum and union fields MUST set `enumName` on `@ApiProperty` / `@ApiPropertyOptional`. Without it the generator (`@hey-api/openapi-ts`) inlines the literal union at every occurrence: there is no reusable named type, and the request and response copies drift silently.
- Use the SAME `enumName` for the same concept on the request DTO and on the response DTO (for example `UpdateUserDto.locale` and `UserResponseDto.locale`). A field typed as an enum on input but as a bare `string` on output is a defect.
- `enumName` values come from the `OPENAPI_ENUM_NAME` map (`src/shared/constants/openapi-enum-name.ts`). Never write the string literal at the decorator; add an entry there for a new named schema.
- Enum VALUES have one source: the shared value list (`LOCALE_CODE_LIST`, `CURRENCY_CODE_LIST` in `@supertool/config`) or, for DB-backed enums, the Drizzle `pgEnum` in `src/database/schemas/enums.ts`. Pass that list to `@IsIn(...)` and to `enum:`. Derive the TS union with `(typeof roleEnum.enumValues)[number]`, spread where a list is needed (`[...roleEnum.enumValues]`), and export a named default (`DEFAULT_ROLE`) instead of repeating the literal in schemas, DTOs or auth config.
- After changing a DTO or a shared value list, run `pnpm generate:client` and commit the result. CI fails on a stale client (`client-drift` job).
- The generated `LocaleCode` and `CurrencyCode` are hey-api-owned types. They have the same names as the types of the `@supertool/config` constants but are distinct, structurally compatible declarations; at call sites prefer importing them from the generated module.

## Dependency injection

- Every constructor injection uses an explicit `@Inject(ClassNameOrToken)` decorator. Never rely on `emitDecoratorMetadata` alone.
- Never use `import type` for an injectable (service, repository, Logger). tsc resurrects type-only imports referenced in decorator metadata, but SWC under Vitest erases them and emits `Object` paramtypes, so DI fails in specs and integration tests. With an explicit `@Inject` the import is used as a value, which keeps the `typescript/consistent-type-imports` lint rule enabled and satisfied.
- Non-class providers use `Symbol` tokens: `DRIZZLE` and `PG_POOL` (`src/database/database.constants.ts`), `ENV` (`src/app/env.schema.ts`). Their TypeScript types may be `import type`, because the token, not the type, drives resolution.

## Configuration and environment

- Every environment variable flows through the single validated schema in `src/app/env.schema.ts` (zod `envSchema` + `parseEnv`, which throws a formatted error on failure). NEVER scatter fallback literals (secrets, URLs, connection strings) in feature modules: add the variable to `envSchema` and read it.
- Use a zod `.default()` ONLY for variables that are safe to default locally (`NODE_ENV`, `PORT`, `AUTH_RATE_LIMIT_DISABLED`, `SEED_OPERATOR_EMAIL`, `SEED_OPERATOR_NAME`, `APP_TIME_ZONE`). Secrets and connection strings (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `AUTH_TRUSTED_ORIGINS`, `SEED_OPERATOR_PASSWORD`) have NO default.
- `AUTH_RATE_LIMIT_DISABLED=true` is for the test suites only. `parseEnv` refuses it with `NODE_ENV=production`, so the API does not start, and there is no variable that bypasses the refusal.
- Module-level singletons built outside Nest DI (the better-auth instance in `src/auth/auth.ts`) call `parseEnv()` directly instead of declaring their own fallbacks.
- Every variable is listed in `apps/api/.env.example` with a local-development value. The git-ignored `.env` carries the real ones.
- A new variable that `parseEnv()` reads while the app is constructed must also go into `globalEnv` of `turbo.json`, and get a non-secret placeholder in the workflow-level `env:` of `.github/workflows/ci.yml`. Turbo runs in strict env mode and strips undeclared variables, so the build and `emit-openapi` fail in CI with "expected string, received undefined". A local `.env` hides the failure (`--env-file-if-exists` bypasses turbo's filter): to reproduce CI, run the build through turbo with the variable only in the shell.

## Testing

- Vitest with SWC decorators (`vitest.config.mts`). Write a co-located `*.spec.ts` for each controller and service.
- Integration specs are named `<feature>.integration.spec.ts`, live in `test/integration/` and run against a real Postgres through the Testcontainers helpers in `test/helpers/` (`build-output.integration.spec.ts` checks the build output and needs no Docker; `database-outage`, `request-log`, `failed-query-log` and `failed-start-log.integration.spec.ts` run the built process against their Postgres). The API has no e2e suite of its own; the browser flows are in `apps/e2e`.
- The recipe for an integration spec is in [docs/ai/knowledge/testing.md](../../docs/ai/knowledge/testing.md).
