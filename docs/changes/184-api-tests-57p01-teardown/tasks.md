# Tasks

Read `design.md` first. Each test is marked **fails on `main`** or **regression guard**; a guard is seen to fail once with the named deliberate break, then the break is undone. Never commit a break. Keep the results for the PR body (section 5).

Files that change:

- `apps/api/test/helpers/end-pool.ts` (new), `end-pool.spec.ts` (new), `integration-app.ts`, `integration-app.spec.ts`, `postgres-container.ts`
- `apps/api/test/integration/pool-teardown.integration.spec.ts` (new), `database-outage.integration.spec.ts`, `migrate-on-boot.integration.spec.ts`
- `docs/ai/knowledge/testing.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`, and this folder

## 1. The race, red

- [ ] 1.1 New `pool-teardown.integration.spec.ts` with one container and no migrations. `afterAll` stops the container again if a test failed before it did (a second `stop()` is safe, see `health.integration.spec.ts`). Set `DATABASE_URL` with `configureTestEnvironment` before the dynamic import of `src/auth/auth.js`.
- [ ] 1.2 Last test of the file: a pool of the test and `authDatabasePool`, each with the delayed `client.end` of design §4, a recording `error` listener and one used, idle client. Call `stopIntegrationApp({ container, poolList })`, wait until both pools have emitted `remove`, and expect no recorded error. **Fails on `main`** with `57P01`; keep the output. Give it `BOOT_TIMEOUT_MS`.

## 2. `endPool`

`end-pool.spec.ts` uses an `EventEmitter` double with `totalCount` and `end`; no Docker.

- [ ] 2.1 With two clients, the promise is still pending after `end()` resolved and one `remove`, and resolves after the second. A `remove` emitted during `end()` counts.
- [ ] 2.2 With no clients it resolves without a `remove`.
- [ ] 2.3 When `end()` rejects, it rejects with the same error at once.
- [ ] 2.4 With fake timers: a client that never closes makes it reject after `POOL_CLOSE_TIMEOUT_MS`, and the message holds the number of open connections.
- [ ] 2.5 After each outcome the pool has no `remove` listener left.
- [ ] 2.6 Implement design §2 in `end-pool.ts`.

## 3. Use it

- [ ] 3.1 `stopIntegrationApp` calls `endPool` for each pool. Give the pool doubles of `integration-app.spec.ts` what `endPool` reads; its four cases keep their assertions. Test 1.2 is green.
- [ ] 3.2 New case in `integration-app.spec.ts`: the container is stopped only after the last `remove` of a pool. **Fails on `main`.**
- [ ] 3.3 Use `endPool` in the `finally` of `runMigrations` (`postgres-container.ts`), `setDatabasePassword` (`database-outage`) and `getPublicTableNameList` (`migrate-on-boot`). Then `git grep -n "\.end()" apps/api/test` shows no direct `end()` of a pool outside `end-pool.ts`.

## 4. Behaviour 2, regression guards

- [ ] 4.1 `end-pool.spec.ts`: while `endPool` waits, `pool.emit('error', error)` throws that error, because the helper adds no `error` listener. Deliberate break: add an empty `error` listener in `endPool`.
- [ ] 4.2 `pool-teardown.integration.spec.ts`, before test 1.2: a query whose own backend is ended (`SELECT pg_terminate_backend(pg_backend_pid())`) rejects with the code `57P01`, on a pool without an `error` listener. Deliberate break: catch the error of the query in the test.
- [ ] 4.3 Check once, without committing it: a temporary spec in which `pg_terminate_backend` ends an idle client of a pool without a listener, and whose assertions pass, still makes the Vitest run exit with a code other than 0. Remove the spec and keep the output for the PR body.

## 5. Docs, archive and PR body

- [ ] 5.1 `docs/ai/knowledge/testing.md`: remove the "Known CI flake" line; add `end-pool.ts` to the helper table; name `pool-teardown.integration.spec.ts` among the specs that do not apply the migrations and boot the app; say in the `poolList` line that the helper waits until the connections are closed, and that a pool a spec ends itself is ended with `endPool`, never with `pool.end()`.
- [ ] 5.2 `DEBT-03`, row 14: the verdict becomes "done in #184: …", with one clause that the cause was reproduced and one on the fix.
- [ ] 5.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-tests-57p01-teardown/` and add one `../` to the two `../../modernization/` links in `proposal.md`. There is no delta to apply.
- [ ] 5.4 PR body notes: what `main` did in 1.2 and 3.2; 4.1 and 4.2 named as regression guards with their breaks; the output of 4.3; the ten results of 6.1; `Knowledge delta:` names `docs/ai/knowledge/testing.md`.

## 6. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [ ] 6.1 `pnpm turbo run test --filter=@supertool/api --force`, ten runs in a row on the final code, all green. Note the exit code and the test counts of each run. A red run restarts the count after its cause is found; it is never just rerun.
- [ ] 6.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [ ] 6.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [ ] 6.4 `pnpm afk:specs check`
- [ ] 6.5 `git diff main --stat -- apps packages` lists only the files named at the top, and nothing under `apps/api/src/`.
