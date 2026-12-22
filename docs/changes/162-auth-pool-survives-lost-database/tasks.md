# Tasks

Read `design.md` first. Scenario names refer to `specs/operations/spec.md`. Every step is test-first. A test marked "regression guard" passes on `main`: see it fail once with the named deliberate break, undo the break, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/database/log-pool-errors.ts` and `log-pool-errors.spec.ts` (new), `database.module.ts`
- `apps/api/src/auth/auth-database.lifecycle.ts` and `auth-database.lifecycle.spec.ts` (new)
- `apps/api/src/modules/health/health.service.ts` and `health.service.spec.ts`
- `apps/api/test/helpers/build-api.ts` (new), `apps/api/test/integration/build-output.integration.spec.ts`, `apps/api/test/integration/database-outage.integration.spec.ts` (new)
- `apps/api/AGENTS.md`, `docs/ai/knowledge/testing.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`
- at archive time, `docs/specs/operations/spec.md` and this folder

## 1. Integration spec, red

- [ ] 1.1 Move the build into a temporary directory (`buildApi`, its constants, and the creation and removal of the directory) from `build-output.integration.spec.ts` to `test/helpers/build-api.ts`. `build-output.integration.spec.ts` uses it and stays green.
- [ ] 1.2 New `database-outage.integration.spec.ts`, set up as in design §5. `beforeAll`: start the container; set the distinctive password of the role over a short-lived connection and close it; only then create the admin pool, on the database `postgres` and with the new password; build; start `main.js` on a free port with `NODE_ENV=production`, the new password in `DATABASE_URL` and a distinctive `SEED_OPERATOR_PASSWORD`; collect stdout and stderr; wait until health answers 200. Do not run migrations: `main.js` applies them and seeds the operator. `afterAll`: stop the child and wait for its exit, then `stopIntegrationApp({ container, poolList: [adminPool] })`, then remove the build directory; a failed `beforeAll` must not leave the child running.
- [ ] 1.3 Case "Postgres ends the idle connections of both pools" (behaviour 1): sign in as the operator, call health, then at once end the connections (design §5) and keep the number that `pg_terminate_backend` ended (at least 2). Wait until the log holds that many new lines with the context `PostgreSQL pool error`; the wait fails at once when the child exits. Then expect: health answers 200, the child has not exited, the number of these lines still equals the number of ended connections, and both `main` and `auth` appear in the field `pool`. **Fails on `main`**: the process exits with code 1.
- [ ] 1.4 Case "The database comes back" (behaviours 2 and 3): sign in and call health, make the database refuse connections, end the open ones and wait for their pool errors in the log as in 1.3. Only then call health (design §5 says why): it answers 503 with exactly the `degraded` / `down` body, and a line with the context `Database ping failed` names the cause (`not currently accepting connections`). Allow connections again: health answers 200 and a sign-in answers 200, in the same process. Allow connections again in a `finally`. **Fails on `main`**: the process exits.
- [ ] 1.5 Case "The output holds no credentials" (behaviour 4), last in the file: the whole stdout and stderr hold neither the distinctive database password, nor the operator's password, nor `postgres://`. Regression guard. Deliberate breaks, one at a time: add `DATABASE_URL`, then `SEED_OPERATOR_PASSWORD`, to the line of the pool error.
- [ ] 1.6 Give 1.3 and 1.4 the explicit timeout `BOOT_TIMEOUT_MS` (the Vitest default is 5 s), and every wait inside them a shorter limit of its own, so that the `finally` of 1.4 runs before the case times out. Keep the sign-ins of the file at 5 or fewer: the auth rate limit is on in production (5 a minute). Run 1.3 and 1.4 against the unchanged production code and keep the output for the PR body.

## 2. Pool listener (behaviour 1)

- [ ] 2.1 `log-pool-errors.spec.ts`: a pool that emits `error` logs once, with the error, the name of the pool and the text `PostgreSQL pool error`. A never-connected `Pool` is enough; no Docker.
- [ ] 2.2 Add `log-pool-errors.ts` and use it in `createPool`.
- [ ] 2.3 `auth-database.lifecycle.spec.ts`: after `onModuleInit`, an `error` emitted on `authDatabasePool` does not throw and is logged once with `pool: 'auth'`. **Fails on `main`**: `onModuleInit` does not exist. Add it empty first and see the spec fail because `emit` throws, which is the defect itself.
- [ ] 2.4 `AuthDatabaseLifecycle` injects `Logger` with `@Inject(Logger)` (a value import, see `apps/api/AGENTS.md`) and attaches the listener in `onModuleInit`. 1.3 is green.

## 3. Failed ping (behaviour 3)

- [ ] 3.1 `health.service.spec.ts`: when the ping fails, the service logs once with the same error object and the text `Database ping failed`, and the report is still exactly `degraded` / `down`. **Fails on `main`**: nothing is logged. When the ping succeeds, nothing is logged (regression guard; deliberate break: log before the `try`).
- [ ] 3.2 `HealthService` injects `Logger` and logs in the `catch`. The controller, the repository and the DTO do not change. 1.4 is green.

## 4. Living docs

- [ ] 4.1 `apps/api/AGENTS.md`, "Database": a `pg` pool that lives as long as the process gets `logPoolErrors`, because an `error` event without a listener ends the process; the better-auth pool gets it in `AuthDatabaseLifecycle`. "Testing": correct the sentence on integration specs if the new spec makes it untrue.
- [ ] 4.2 `docs/ai/knowledge/testing.md`: add `build-api.ts` to the helper table, and say that `database-outage.integration.spec.ts` runs the built process instead of `AppModule` and lets it apply the migrations.
- [ ] 4.3 `DEBT-03`, rows 11 and 12: the status becomes done in #162, with one clause on what was done. Row 11 also says that the crash was reproduced.

## 5. Archive

- [ ] 5.1 Add the two requirements of the delta to `docs/specs/operations/spec.md`, unchanged.
- [ ] 5.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-auth-pool-survives-lost-database/` and add one `../` to the `../../modernization/` link in `proposal.md`.

## 6. PR body notes

- [ ] 6.1 What `main` did (design §1 and the output of 1.6), and each test named "fails on `main`" or "regression guard" with its deliberate break.
- [ ] 6.2 Drift class `no-op`, a true `Knowledge delta:` line with the docs of section 4, and the note that the PR needs the `approved` label (risky path).

## 7. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [ ] 7.1 `pnpm turbo run test --filter=@supertool/api --force`
- [ ] 7.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [ ] 7.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [ ] 7.4 `pnpm turbo run generate:client --force`, then `git status --porcelain -- packages/shared/src/generated` is empty
- [ ] 7.5 `pnpm afk:specs check`
