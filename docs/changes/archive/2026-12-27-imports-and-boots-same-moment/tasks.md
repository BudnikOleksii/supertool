# Tasks

Story: #342

Read `design.md` first: the locks, the wait and the repair of the operator are decided there.

Files that change:

- `apps/api/src/database/seeds/seed-transactions.ts`, `seed-operator.ts`
- new `apps/api/src/database/run-with-start-lock.ts`; `run-migrations.ts` and `run-seed.ts` next to it
- a new file under `apps/api/src/database/` for the lock of the user
- `apps/api/src/modules/transactions/transactions.repository.ts` (`runImport` only)
- new `apps/api/test/integration/concurrent-imports.integration.spec.ts` and `concurrent-starts.integration.spec.ts`; a helper in `apps/api/test/helpers/` that waits for blocked connections
- `apps/api/AGENTS.md`, `docs/ai/knowledge/testing.md`, `docs/modernization/tasks/DEBT-02-import-seed-engine.md`, `docs/specs/operations/spec.md`, `docs/specs/import-export/spec.md`, and this folder

No DTO, no controller, no migration and nothing generated changes. `src/auth/auth.ts` stays as it is.

## Proof of each behaviour

Scenario names refer to the deltas in `specs/`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `concurrent-imports.integration.spec.ts` | 1.2–1.4, 1.6 |
| B2 | `concurrent-imports.integration.spec.ts` | 1.5, 1.6 |
| B3 | `concurrent-imports.integration.spec.ts` | 2.1, 2.2 |
| B4 | `concurrent-starts.integration.spec.ts` | 3.1–3.3 |
| B5 | `concurrent-starts.integration.spec.ts` | 4.1–4.6 |

Write each test before its code, run it, and keep the failure for the PR body. A test that is green on the old code is a regression guard: see it fail once with a deliberate break in a scratch worktree (`phase-rules.md`, "Old or broken code"). The guards known now are 1.3, 1.5, 4.2, 4.3 and 4.5.

## 1. Imports of one user (B1, B2)

- [x] 1.1 The test helper: it polls `pg_locks` (`NOT granted`) until a given number of connections of the database is blocked, and fails after a deadline that names what it waited for. No test sleeps for a fixed time. The count must hold for the old and the new code, so that an old-code run fails on the result and not on the wait.
- [x] 1.2 Scenario "Two files with the same new categories in another order", over HTTP. To make the deadlock certain: a connection of the test inserts the main category M for this user and does not commit. File 1 names A, M, B and file 2 names B, M, A. Start both imports, wait for two blocked connections, roll the test connection back. The old code answers one with a 500 (`40P01`).
- [x] 1.3 Scenario "The same file twice at the same moment", held in the same way. Assert both answers, and the stored rows by their content.
- [x] 1.4 Scenario "The first import takes longer than the limit of a statement". A connection of the test takes the lock of the user itself, through the function of 1.6, and an import starts. Wait until the import is blocked, and release only when the database shows that more than the 5 s of `statement_timeout` have passed since then (`clock_timestamp()` in the polled query). See it fail with a plain `pg_advisory_xact_lock`, without the retry.
- [x] 1.5 Scenario "Another user imports": hold the import of one user as in 1.2, import for a second user, and assert that the second one has answered while the first is still blocked. The break to see: one lock for all users.
- [x] 1.6 The lock of the user and the wait (`design.md` 1 and 2). `seedTransactions` takes `Database` and opens the transaction; `runImport` calls it with `this.db`. The lock comes before `selectImportKeySet`.

## 2. The batches (B3)

- [x] 2.1 Scenario "A batch in the middle fails". A trigger that the test creates, and drops afterwards, refuses one row of the second of three batches with an SQLSTATE of its own. Call `seedTransactions` with a Drizzle client that has a `logger`, and count the inserts into `transactions`: two, where the old code sends three. Then import the same file over HTTP and assert that the error that the exception filter logs has that SQLSTATE in its cause, and that the account has no row.
- [x] 2.2 `insertTransactionRows` awaits one batch after the other. If `no-await-in-loop` rejects a loop, chain the batches with `reduce`; do not disable the rule.

## 3. Two starts (B4)

Two calls of `prepareDatabase` stand for two processes: each opens its own connections. Give each scenario its own empty database in the one container; `src/auth/auth.ts` reads `DATABASE_URL` when it is loaded, so reset the modules between them, and close every `authDatabasePool`.

- [x] 3.1 Scenario "Two starts on an empty database". A connection of the test runs `CREATE SCHEMA drizzle` and does not commit. Start both, wait for two blocked connections, roll back. The old code fails in the migrations.
- [x] 3.2 Scenario "Two starts on a migrated database without an operator". A connection of the test holds `LOCK TABLE users IN ACCESS EXCLUSIVE MODE`. Start both, wait for two blocked connections, release. The old code fails in the sign-up. Assert one user, one credential account, `admin`, `UAH`, finished onboarding, and the rows of the seed file once.
- [x] 3.3 `run-with-start-lock.ts`, used by `runMigrations` and by `runSeed` (`design.md` 3). `prepare-database.ts` and its spec stay unchanged.

## 4. An interrupted start (B5)

- [x] 4.1 Scenario "The operator has no credential account": seed, delete the account row, set role, currency and onboarding back, seed again, sign in through `auth.api.signInEmail`. The old code leaves the operator without an account.
- [x] 4.2 Scenario "The operator has no role".
- [x] 4.3 Scenario "The operator changed the password". The break to see: a repair that always writes the password.
- [x] 4.4 Scenarios "The seed is interrupted between its rows" and "A run after an interrupted one". A connection of the test holds an uncommitted subcategory of the seed under an existing main category, so that `seedTransactions` stops after it has written main categories. Wait until it is blocked, end its connection with `pg_terminate_backend`, and expect the rejection. The pool of the test needs an `error` listener. Assert that the run left nothing, then run again and compare the report with the rows in the database. The old code leaves main categories behind.
- [x] 4.5 Scenario "A part of the data exists already": the counts equal the rows that are new in the database.
- [x] 4.6 Scenario "The data cannot be stored": a deferred constraint trigger that the test creates fails at the commit. The logger that the test passes gets no report. Then log the report after the commit.
- [x] 4.7 `seed-operator.ts`: create the missing credential account (`design.md` 4).

## 5. The time of an import (acceptance criterion 2)

- [x] 5.1 Measure by hand `POST /api/v1/transactions/import` with `TRANSACTION_IMPORT_MAX_ROWS` new rows, built from the seed file and repeated with other dates. Once on `origin/main` in a scratch worktree and once on the branch, against the same kind of Postgres container, with a new account for each run and at least five runs. Keep the median and the range of both for the PR body. Never use a real database. Remove the containers and the worktree.

## 6. Docs and archive

- [x] 6.1 `DEBT-02`, items 3, 6, 10 and 11: the verdict says what was done, with #342. The status of the card stays unless no item is open.
- [x] 6.2 `apps/api/AGENTS.md`, "Database": the lock of the user and why its wait is retried; the start lock and that it is never nested; that `seedTransactions` opens its own transaction.
- [x] 6.3 `docs/ai/knowledge/testing.md`: the new helper in the table of helpers.
- [x] 6.4 Apply both deltas to `docs/specs/operations/spec.md` and `docs/specs/import-export/spec.md`.
- [x] 6.5 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-imports-and-boots-same-moment/`.

## 7. Gates and PR body

- [x] 7.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment. Run the two new specs several times in a row: they must not depend on timing.
- [x] 7.2 `pnpm gates` is green on the last commit of the branch.
- [x] 7.3 Hand over for the PR body, in the report of the phase: the times of 5.1; how each new test was seen to fail, and why that was the right reason; that the migrations got a lock too, with the reason; a true `Knowledge delta:` line.
