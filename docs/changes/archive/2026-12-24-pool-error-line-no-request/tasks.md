# Tasks

Story: #232

Read `design.md` first. Scenario names refer to `specs/operations/spec.md`.

Files that change:

- `apps/api/src/database/log-pool-errors.ts` and `log-pool-errors.spec.ts`
- `apps/api/test/integration/database-outage.integration.spec.ts`
- `apps/api/AGENTS.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`, `docs/modernization/workstreams/ws4-sdd.md`
- at archive time, `docs/specs/operations/spec.md` and this folder

`database.module.ts`, `logger-options.ts` and `apps/api/src/auth/**` do not change.

Write the tests of sections 1 and 2 first and run them against the unchanged code: each is marked **fails on `main`** or **regression guard**. A guard is seen to fail once with the named deliberate break; then undo the break and never commit it. Keep the results for the PR body. The existing tests keep their assertions.

## 1. A real pool error (`database-outage.integration.spec.ts`)

Add `req` (with `id` and `url`), `res` (with `statusCode`) and `responseTime` as optional fields to the `LogLine` interface of the file.

- [x] 1.1 Test, scenario "A request opened the connection": in the case "keeps running and logs one error per connection when Postgres ends the idle ones", every new line of a pool error has no `req`. The health requests of the spec open the connection of the main pool. **Fails on `main`**, on a line with `pool` `main`: this is the reproduction of the cause. Note the `req.url` of that line for the PR body.
- [x] 1.2 Test, scenario "The lines of a request keep their request": in the outage case, the line `Database ping failed` has `req.url` `/api/v1/health`, and so has the request line of the same request. Other health requests have the same URL, so find that line as the one with a `responseTime` and the `req.id` of the `Database ping failed` line; wait for it with `waitUntil`, and expect its `res.statusCode` to be 503. **Regression guard**; break: a `req` serializer in `logger-options.ts` that returns `undefined`.

## 2. The whole line (`log-pool-errors.spec.ts`)

- [x] 2.1 Test, scenario "The line holds only the fields of the error and of the logger", for `main` and for `auth` (`it.each`): register the listener outside any context, then emit the error inside `runInContext` of the `PinoLogger` of the file, with a `req` and one more field as `bindings`. The keys of the written line are exactly `level`, `time`, `pid`, `hostname`, `context`, `err`, `pool` and `msg`, in any order. **Fails on `main`**, on `req` and the extra field only. `msg` is the message of the error, which pino adds; it is part of the line today and stays.
- [x] 2.2 The existing cases of the file already cover the level, the message 'PostgreSQL pool error' (the key `context` of the line), the error without its client and the name of the pool. They stay as they are. **Regression guard**; break: `logger.warn` instead of `logger.error`, and no `pool` in the logged object.

## 3. Fix

- [x] 3.1 In `log-pool-errors.ts`, wrap the listener in `AsyncResource.bind` from `node:async_hooks`, as in `design.md`. The tests of sections 1 and 2 are green: `pnpm --filter @supertool/api exec vitest run <file>` for each file (the integration spec needs Docker).

## 4. Docs and archive

- [x] 4.1 `apps/api/AGENTS.md`, the `logPoolErrors` bullet in "Database": the listener runs in the context of its registration, so that the line names no request; call `logPoolErrors` while the application starts, never inside a request.
- [x] 4.2 `DEBT-03`, row 21: the status becomes "done in #232: …", with one clause on the cause and the fix.
- [x] 4.3 `ws4-sdd.md`, backlog row 19: add `**Done:** #232.`, as in row 17.
- [x] 4.4 Apply the delta: add the requirement to `docs/specs/operations/spec.md`, after "The line of a pool error describes the error without the database client".
- [x] 4.5 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-pool-error-line-no-request/`.

## 5. Gates and PR body

- [x] 5.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets its environment.
- [x] 5.2 `git diff origin/main --stat` lists only the files named at the top: no DTO, no controller, nothing under `packages/` or `apps/api/src/auth/`. The drift class is `no-op`; the CI job `client-drift` confirms it.
- [x] 5.3 `pnpm gates` is green on the last commit of the branch. Keep its last line for the PR body.
- [x] 5.4 PR body notes: the cause; each test with its mark, and for a guard the break and the failure it gave; that the better-auth pool shares the listener and needed no change of its own; the drift class `no-op`; the last line of 5.3; a true `Knowledge delta:` line.
