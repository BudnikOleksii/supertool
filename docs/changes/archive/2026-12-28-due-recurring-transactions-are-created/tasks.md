# Tasks

Story: #371

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `apps/api/src/modules/recurring-transactions/`: `find-next-recurring-date.ts`, `recurring-transactions.{service,repository,module}.ts`, `dtos/recurring-transaction-response.dto.ts` (one description); new `find-due-date-list.ts`, `recurring-transaction-dates.service.ts`, `due-transactions.service.ts`, `due-transactions.scheduler.ts`, `get-loggable-error.ts`; their specs
- `apps/api/src/database/schemas/recurring-transactions.ts`; a new generated migration `0010_*` with its snapshot and the journal
- `apps/api/src/database/log-pool-errors.ts` and its spec (`design.md` §8)
- `apps/api/src/modules/health/health.client.spec.ts` (must not start the job)
- `apps/api/src/modules/analytics/analytics-cache.service.ts` and its spec
- `apps/api/src/modules/transaction-categories/transaction-categories.service.ts` (the order of two moves)
- `apps/api/test/integration/`: new `due-transactions.integration.spec.ts`; `recurring-transactions.integration.spec.ts` only when a test there needs it
- generated: `packages/shared/core/src/api-contract/`, and the client when it changes
- docs: `apps/api/AGENTS.md`, `docs/ai/knowledge/testing.md`, `docs/modernization/decisions.md`, the living specs `recurring-transactions` and `operations`, this folder

No new dependency, no new environment variable, no change of the shape of the API contract.

## Proof of each behaviour

All paths are under `apps/api/`. `due` is `test/integration/due-transactions.integration.spec.ts` (Postgres), `dates` is `src/modules/recurring-transactions/find-due-date-list.spec.ts`, `job` is `src/modules/recurring-transactions/due-transactions.service.spec.ts`, `rule` is `src/modules/recurring-transactions/recurring-transaction-dates.service.spec.ts` (added in the review; it took the cases of 2.2 about the dates, the lock and the cache from `job`), `scheduler` is `src/modules/recurring-transactions/due-transactions.scheduler.spec.ts`, `service` is `src/modules/recurring-transactions/recurring-transactions.service.spec.ts`, `cache` is `src/modules/analytics/analytics-cache.service.spec.ts`, `pool` is `src/database/log-pool-errors.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1, when | `scheduler` for the interval; `rule` for the first moment of a day in the time zone | 2.2, 3.1 |
| B1, the values | `due` | 4.2 |
| B2 | `due`; `service` | 2.4, 4.1 |
| B3 | `due`, with a new start of the API; `dates` | 1.1, 4.2, 4.3 |
| B4 | `service`; `due` | 2.3, 4.1 |
| B5, a stop in the middle | `due` | 4.4 |
| B5, a restart | `due` | 4.2 |
| B5, two processes | `due` | 4.5 |
| B6, created by the job | `due`; `rule`; `cache` | 1.3, 2.2, 4.6 |
| B6, created by the request that stores the rule | `due`; `rule`; `service` | 2.4, 4.6 |
| B7 | `due` | 4.7 |
| B8 | `due`; `job`; `scheduler`; `pool` for a lost connection | 1.4, 2.2, 3.1, 4.4, 4.8 |

Acceptance criteria with a proof of their own: A2 is `design.md` §5 and the fixed moments in every step below; A3 is steps 1.1 and 4.2; A4 is step 4.3; A5 is steps 3.1 and 4.10; A6 is step 5.1; A7 is step 6.2.

## 1. The dates, the column, the cache

- [x] 1.1 `find-due-date-list.spec.ts`, a table of cases with a rule, the first day `F` and today:
  - monthly from 2027-01-31, `F` 2027-02-01, today 2027-04-01: 2027-02-28 and 2027-03-31; the same over February 2028 gives 2028-02-29;
  - a date on `F` and a date on today both count; a date one day before `F` and one day after today do not;
  - monthly from 2020-01-05, `F` 2026-12-28: nothing on 2027-01-04, 2027-01-05 on that day;
  - daily, every 2 weeks and yearly over several missed dates; a start date in the future; the end date on a date, one day before it, and before `F`; `F` after today.

  Then write `findDueDateList` over `findNextRecurringDate`, whose parameter `today` becomes `fromDate`.
- [x] 1.2 Add `last_created_date` to the schema file (`design.md` §1), then `pnpm --filter @supertool/api db:generate`. Commit the generated migration as it is; it only adds the column.
- [x] 1.3 `cache`: a value whose computation started before `invalidateUser` and ended after it is not served to the next read. Then change `getOrCompute` as in `design.md` §7.
- [x] 1.4 `pool`: after `pool.emit('connect', client)`, a `client.emit('error', …)` does not throw, also a second time, and writes no line. Then add the listener to `logPoolErrors` (`design.md` §8). The existing cases and `database-outage.integration.spec.ts`, which counts one line for each lost idle connection, stay green without a change.

## 2. The services

- [x] 2.1 Repository: bound to a `DatabaseExecutor` with `runInTransaction`, like `TransactionCategoriesRepository`; a read of the schedules of all rules; a read of one rule by id with `FOR UPDATE`, without the joins of `findJoined` (Postgres refuses the lock on the nullable side of an outer join); the insert of its transactions; the update of `last_created_date`. `create` takes `createdAt`.
- [x] 2.2 `job` with a mocked repository and given moments:
  - a daily rule in `Europe/Kyiv` that already created 2026-12-31: at 2026-12-31T21:59:59Z nothing, at 22:00:00Z the transaction of 2027-01-01;
  - the dates come from the rule that was read with the lock, not from the first list;
  - a rule that fails between two others: both others are done, the error is logged once with the id of the rule, and the next check tries it again. The error is a `DrizzleQueryError` whose parameters and whose cause's `detail` hold an amount and a note; the arguments of the logger hold neither of them;
  - an error with `params` and without a cause is logged with its name only (`design.md` §6);
  - the read of the first list fails: the check resolves, the error is logged once without a rule id, and the next check does the work;
  - the cache of the user is dropped after a success and after a failure;
  - when its `AbortSignal` is aborted, it finishes the current rule and starts no other.
- [x] 2.3 `service`, reads: a monthly rule on a day that is its date has this day as the next date without `last_created_date`, and the following date with it; the last date before the end date, already created, gives `null`; an older `last_created_date` changes nothing. The answer does not hold `lastCreatedDate`.
- [x] 2.4 `service`, create: a rule whose next date is today creates that one transaction and answers with the following date, or `null` when the end date is today. A rule from 2020 whose next date is later creates nothing. `createdAt` is the moment that decided today. `invalidateUser` is called for the user after the database transaction has ended when a transaction was created, and not when none was. Then write the code and add `AnalyticsCacheModule` to the imports of the module; the existing test of `create` changes its expected next date.

## 3. The scheduler

- [x] 3.1 `scheduler` with fake timers and a mocked service: a check runs in `onApplicationBootstrap` with the current moment; the next one 60 seconds after the end of the last; none starts while one is running; a check that throws is logged, fails neither the start nor the next check; `beforeApplicationShutdown` waits for a running check and then `vi.getTimerCount()` is 0, also when the check ends after the shutdown began; when `beforeApplicationShutdown` runs before `onApplicationBootstrap` (a SIGTERM during the start), no check runs and no timer is set; a second call of `beforeApplicationShutdown` does nothing; an application that is created and closed without `init()` runs no check (this is what `emit-openapi.ts` does).
- [x] 3.2 `health.client.spec.ts` starts the whole `AppModule` with the default `DATABASE_URL`, which is the local database of the developer. Before the scheduler is in the module, override the service it calls: `.overrideProvider(DueTransactionsService)` (`api-boundaries/module-isolation` lets another module import only a `*.service.ts`). `openapi.spec.ts` needs nothing: it never initialises the application.
- [x] 3.3 Add both providers to the module.

## 4. Against Postgres

`due-transactions.integration.spec.ts` boots the real API with a fixed `Date` (`design.md` §5). Set the date after the container has started, and go back to real timers before it stops. A new start of the API is: close the app, `vi.resetModules()` (the pool of better-auth is a singleton of its module), set the next date, boot again. A session ends after some days, so sign in again after a jump. With a fixed `Date` the deadline of `waitUntilFound` never passes; the timeout of the test ends it.

- After `vi.resetModules()`, import the classes for `app.get(…)` dynamically: a static import is another DI token.
- The timer of the app is real and fires after 60 seconds. In 4.4, 4.5, 4.6, 4.8 and 4.9 stop it after the boot with `beforeApplicationShutdown()` of the scheduler, and run each check through the service with a given moment. Otherwise a check of the app can change the number of blocked connections or of log lines.
- The main pool ends a statement after 5 seconds. Release each lock that a test holds well within that time.

- [x] 4.1 B2 and B4: on 2026-12-28 a rule with the start date 2020-12-28, every month, answers 201 with the next date 2027-01-28, and the user has exactly one transaction, dated 2026-12-28, as soon as the answer is there. With the end date 2026-12-28 the next date is `null`. When the insert of the transaction fails (a trigger of the test), the answer is 500 and neither the rule nor a transaction is stored.
- [x] 4.2 B1, B3, B5 and A3: a monthly rule from 2027-01-31 with an amount, a currency, a subcategory and a note, stored on that day. After a new start on 2027-04-01, without any request, the transactions are 2027-01-31, 2027-02-28 and 2027-03-31, each with the type, amount (a text), currency, category and note of the rule. `GET /:id` tells 2027-04-30. One more start on the same day adds nothing.
- [x] 4.3 B3 and A4: a monthly rule stored on 2026-12-28 with the start date 2020-01-05 has no transaction then, none after a start on 2027-01-04, and exactly the one of 2027-01-05 after a start on 2027-01-06. A row inserted by the test with `last_created_date` `null` and `created_at` 2026-12-28T10:00:00Z, daily, as story 01 stored it: a start on 2026-12-30 creates 28, 29 and 30 December. The same with `created_at` 2026-12-28T22:30:00Z starts on 29 December, the day in Kyiv.
- [x] 4.4 B5, a stop in the middle: a trigger of the test makes the update of `last_created_date` wait for an advisory lock that the test holds, so the transactions are already inserted. `pg_terminate_backend` ends that connection (its pid comes from `waitForBlockedConnections`). The check still resolves, the error line holds the id of the rule, `GET /api/v1/health` answers 200, and no transaction of the rule is stored. The test adds no error listener of its own to the pool of the app: without step 1.4 the lost connection is an uncaught exception, which fails the run of vitest. Without the trigger, the next check creates each date once.
- [x] 4.5 B5, two processes: two instances of the job service, each with a pool of its own. The test holds the row of a rule with three missed dates, waits with `waitForBlockedConnections` until both wait for it, and releases it. Three transactions exist, one for each date.
- [x] 4.6 B6, in two cases. In both, read the dashboard summary of the month first, so that it is cached.
  - The request: `POST` a rule whose date is today. The next read of the summary holds its amount.
  - The job: run the check for a due date with `app.get(…)` and a given moment. The next read of the summary holds the new amount. The list and the CSV export show the transaction; a `PATCH` and a `DELETE` of it succeed.
- [x] 4.7 B7: change the amount and the date of one created transaction and delete another. The answer of `GET /:id` for the rule is the same before and after. After a check on the same day and a new start, neither is created again and the changed one keeps its values.
- [x] 4.8 B8: three rules are due, and a trigger of the test refuses the transaction of the second. The first and the third have theirs, the API still answers, the error line names the id of the second and holds neither its amount nor its note. Without the trigger, the next check creates the missing transaction.
- [x] 4.9 The delete of a category at the moment when the job works on a rule in it: hold the job with the trigger of 4.4, send the delete with a target, wait until both are blocked, release. The answer is 204, and the created transaction and the rule are in the target. It fails with 500 before the next line. Then move the rules before the transactions in `moveLinkedTransactions`.
- [x] 4.10 A5: after `app.close()` the database has no connection except the ones of the test (`pg_stat_activity`).

## 5. The contract, docs and archive

- [x] 5.1 `apps/api/AGENTS.md`: a section on the background job (what it does, when it runs, the time given as a parameter, one database transaction per rule with the row locked, what `last_created_date` means, how it stops, why it does not run in `emit-openapi.ts`, what its log line must not hold, that a second API process can show old numbers of the dashboard for up to five minutes, and that a unit spec that starts `AppModule` must override `DueTransactionsService`). Extend the line on `logPoolErrors`: it also keeps a listener on each client, for a connection that is lost while it is in use. Correct the two lines on the next date and on "today", which say that the date is counted from today only and that the clock is read once per request.
- [x] 5.2 The description of `nextDate` in the response DTO: the nearest date from today on for which no transaction was created yet; `null` when none is left. Then `pnpm generate:client`; only this comment changes in the generated files.
- [x] 5.3 `docs/ai/knowledge/testing.md`: how a spec boots the API on a fixed date and starts it again; a spec that starts `AppModule` without a database container overrides `DueTransactionsService`, or the job writes to the local database.
- [x] 5.4 `docs/modernization/decisions.md`: a row with the next free number (T-158 on 2026-12-28): the background job of the API is a timer in the process, without `@nestjs/schedule`; the database, not the timer, makes each date unique; a second job or a schedule by the clock reopens it. Source: #371.
- [x] 5.5 Apply the deltas to `docs/specs/recurring-transactions/spec.md` and `docs/specs/operations/spec.md`. The Purpose of the first says that no transaction is created from a rule yet: correct it (the system creates the transaction of each date by itself; no screen shows the rules yet). Move this folder to `docs/changes/archive/<YYYY-MM-DD>-due-recurring-transactions-are-created/`.

## 6. Gates and PR body

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [x] 6.2 `pnpm gates` is green on the last commit of the branch.
- [x] 6.3 Hand over for the PR body, in the report of the phase: the migration, so the PR needs the label `approved` of the owner; at the first start after the merge, the rules that exist create their dates since the day they were stored; the kind of the change of the generated client; a true `Knowledge delta:` line.
