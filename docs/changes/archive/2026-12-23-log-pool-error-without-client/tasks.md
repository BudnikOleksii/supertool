# Tasks

Story: #207

Read `design.md` first. Scenario names refer to `specs/operations/spec.md`. Every step is test-first. A test marked "regression guard" passes on `main`: see it fail once with the named deliberate break, undo the break, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/database/log-pool-errors.ts` and `log-pool-errors.spec.ts`
- `apps/api/test/integration/database-outage.integration.spec.ts`
- `apps/api/AGENTS.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`, `docs/modernization/workstreams/ws4-sdd.md`
- at archive time, `docs/specs/operations/spec.md` and this folder

`apps/api/src/auth/**`, `logger-options.ts` and `database.module.ts` do not change.

## 1. Unit spec on the real log output

`log-pool-errors.spec.ts` gets a helper that builds the `Logger` of `nestjs-pino` with `buildLoggerOptions` and a stream that collects the lines (`new Logger(new PinoLogger({ pinoHttp: [options, stream] }), {})`), so that the assertions read the written JSON and not the arguments of a mock. The pool is a `Pool` that never connects; the error is a `DatabaseError` of `pg` with `code` `57P01`, and its `client` is a `Client` that never connects, with distinctive values for `processID` and `secretKey`.

- [x] 1.1 Case "Postgres ends an idle connection": the line has no `err.client`, and its raw text holds neither distinctive value. **Fails on `main`.**
- [x] 1.2 Case "The rest of the error is kept", with the same error: `err.type` is `DatabaseError`, `err.message`, `err.stack` and `err.code` are those of the error, `pool` is the given name, and the level is that of an error. Regression guard; deliberate break after 1.5: log `pino.stdSerializers.err(err)` without its `client` (the type becomes `Object`).
- [x] 1.3 Case "The error object is not changed": a second `error` listener, added after `logPoolErrors`, gets the same error object, and its `client` is still the same `Client`. Regression guard; deliberate break after 1.5: `delete err.client` in the listener.
- [x] 1.4 Case "An error without a client": the existing test stays as it is (the logger gets the same error object). Add an assertion on the written line for a plain `Error`: type, message, stack and pool, and no `code`. Regression guard; deliberate break: log only `err.message`.
- [x] 1.5 Change `log-pool-errors.ts` as in `design.md`. 1.1 to 1.4 are green.

## 2. A real pool error

- [x] 2.1 In `database-outage.integration.spec.ts`, extend the case "keeps running and logs one error per connection when Postgres ends the idle ones"; its present assertions stay (they are the guard for "the API keeps running"). Every new line of a pool error, of `main` and of `auth`, has no `err.client`, and has `err.type` `DatabaseError`, `err.code` `57P01`, a message and a stack. Add the fields to the `LogLine` interface of the file. **Fails on `main`** because of `client`.
- [x] 2.2 Run 2.1 once with the listener of `main` and once with the new one, and note the length in characters of one real line of each for the PR body. Print it temporarily; do not commit the print, and do not put the line of `main` itself into the PR body. Do not assert a length.

## 3. Living docs

- [x] 3.1 `apps/api/AGENTS.md`, the `logPoolErrors` bullet in "Database": add that it logs the error without the `client` that `pg-pool` attaches.
- [x] 3.2 `DEBT-03`, row 15: the status becomes done in #207, with one clause on what was done.
- [x] 3.3 `ws4-sdd.md`, backlog row 14: add `**Done:** #207.`, as in row 12.

## 4. Archive

- [x] 4.1 Append the requirement of the delta, unchanged, to `docs/specs/operations/spec.md`.
- [x] 4.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-log-pool-error-without-client/`.

## 5. PR body notes

- [x] 5.1 The line length before and after (2.2); each test named "fails on `main`" or "regression guard" with its deliberate break.
- [x] 5.2 Drift class `no-op`, and a true `Knowledge delta:` line with the docs of section 3.

## 6. Gates

Give the commands the placeholder values of the top-level `env:` block of `.github/workflows/ci.yml` as literals (phase rules). The integration specs need Docker.

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 6.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 6.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 6.4 `pnpm turbo run generate:client --force`, then `git status --porcelain -- packages/shared/core/src/api-contract packages/adapters/backend-api/src/generated` is empty
- [x] 6.5 `pnpm afk:specs check`
