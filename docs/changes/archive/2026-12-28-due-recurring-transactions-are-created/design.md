# Design

"Rule" is a recurring transaction, "job" is the background work that creates its transactions.

## 1. One new column: `last_created_date`

`recurring_transactions` gets `last_created_date` (`date`, nullable, no default): the last date for which the rule created a transaction. The column is written in the same database transaction as the created rows.

- **Dates to create**: every date of the rule from `F` to today that is not after the end date. `F` is the day after `last_created_date`, or, without one, the day of `created_at` in `APP_TIME_ZONE`, that day included.
- **Next date in the answers**: the first date of the rule from the later of today and the day after `last_created_date`. It stays calculated, not stored. Because it follows from the column, the created transaction and the new next date become visible together, as the story asks.
- **Rules that exist already** have `null` in the column and need no backfill: the day they were stored is their lower bound.
- `updated_at` of the rule does not change: the user changed nothing.
- The column is not part of the API contract. The list and the single read must not spread it into their answer.

Rejected: a stored `next_date`. Its value for the existing rules needs the rhythm, which lives only in `findNextRecurringDate`; the migration would have to write it again in SQL. It would also not say whether today's transaction was already created, which story 04 needs.

## 2. The dates

`findNextRecurringDate` stays the only place that knows the rhythm. Its parameter `today` now also gets other days, so it is renamed to `fromDate`. A new pure function `findDueDateList` calls it repeatedly, from `F`, then from the day after each result, until the result is after today or `null`. Each date is counted from the start date, so a rule from the 31st returns to the 31st after February.

The loop starts at `F`, never at the start date: a start date in the year 0100 costs nothing.

## 3. Exactly once

Each rule has a database transaction of its own:

1. read the rule by id with `FOR UPDATE`, from `recurring_transactions` alone; nothing to do when it is gone;
2. calculate its dates from the row that was just read, not from the row of the first list;
3. insert the transactions in one statement;
4. set `last_created_date` to the last of them.

A stop or an error before the commit leaves nothing. That the process survives a connection lost at this point needs §8. A second process waits at step 1, then reads the new `last_created_date` and finds nothing to do. A transaction that the user changes or deletes does not matter, because the column, not the list of transactions, says what was created.

One `INSERT` for all missed dates is enough: 9 values per row against the limit of 65535 is more than 7000 rows, about 20 years of a daily rule.

`POST /recurring-transactions` uses the same steps in the database transaction that stores the rule. It stores the moment that decided "today" as `created_at`, so that a request around midnight has one day, not two. When today's transaction cannot be created, the request fails and no rule is stored. After the commit it drops the cached numbers of the user (§7).

The repository of the rules inserts into `transactions` itself, bound with `runInTransaction`, as `TransactionCategoriesRepository` does for its moves: the insert and the update share a database transaction, and no executor leaves a repository.

**Delete of a category at the same moment.** Today the delete moves the transactions first and the rules second. When the job holds the rule, the delete has already moved the transactions, waits for the rule, and then fails with a 500, because the job added a transaction to the old category. The delete therefore moves the rules first: it waits for the job there, and the later move of the transactions sees the new one. The delete of an account already starts with the rules and needs no change.

## 4. The job: a timer without a new dependency

A provider `DueTransactionsScheduler` in the module:

- `onApplicationBootstrap` runs the first check and waits for it. After `app.listen` the missed transactions exist, before the first request. An error in the check never fails the start.
- After each check it sets one `setTimeout` of 60 seconds. The next check starts after the last one has ended, so checks never overlap, and a date is created about one minute after midnight, well inside five minutes.
- `beforeApplicationShutdown` clears the timer, aborts the `AbortSignal` that the check got, and waits for the check, which ends after the rule it is working on. When it runs before `onApplicationBootstrap`, no check starts. The signal is a parameter of the service, not a state of it, so a test can stop the scheduler and still run a check. The pool ends later, in `onApplicationShutdown`.

`emit-openapi.ts` creates the application and never initialises it, so `onApplicationBootstrap` does not run there and no database is asked. Do not start the work in a constructor or in a provider factory.

Rejected: `@nestjs/schedule` (12.0.5, brings `cron`). There is one job with a fixed interval, and the first run, the wait at shutdown and the ban on overlap would still be our code. The library would replace one `setTimeout`. This is a decision for `docs/modernization/decisions.md`.

The check reads the schedule of all rules and decides in TypeScript which are due, because the rhythm is not in SQL. The tool is personal and has tens of rules.

Three providers instead of two, because a constructor takes at most three parameters (`max-params`): `RecurringTransactionDatesService` holds everything that depends on today (the next date, the due rules, the database transaction of one rule, the cache), `DueTransactionsService` runs the check over all rules and logs the failures, and `DueTransactionsScheduler` holds the timer.

## 5. The current time

The service gets the moment as a parameter (`now: Date`). Only two places read the clock: the scheduler and the request. Tests of the service pass a moment. Tests that boot the API set it with `vi.useFakeTimers({ now, toFake: ['Date'] })`, as the service spec of this module already does; the other timers stay real, so Postgres and HTTP work.

## 6. A failed rule

The service catches the error of each rule and goes on with the next. The failed rule keeps its `last_created_date`, so the next check tries it again. An error of the first list (the database is away) is logged without a rule id and ends only that check.

**The log line must not hold the amount or the note, and the error itself holds both.** The message and the stack of `DrizzleQueryError` contain the parameters of the query, and `detail` of a Postgres error contains the refused row. So never pass the error to the logger. Log `ruleId` with only the name, the message, the `code` and the `constraint` of its cause.

The service must not import `drizzle-orm` or `src/database/` for this (`api-boundaries/layer-direction`), so it does not ask for the class `DrizzleQueryError`. It reads the shape: when `error.cause` is an `Error`, it logs the fields of the cause; when there is no cause and the error has `params`, it logs the name only; any other error is logged with the same four fields of its own. The failed read of the first list uses the same code.

When the connection is lost, the `rollback` of drizzle fails too and its error replaces the first one. The line then says that the connection was terminated or is not usable, without the `code` of Postgres. That is enough to find the cause, so no code keeps the first error.

## 7. The analytics cache

Two places create transactions, and both call `invalidateUser` outside the database transaction, after it has ended.

**The request.** `RecurringTransactionsService.create` calls it for the signed-in user after the commit, when it created today's transaction. A rule whose next date is later changes no number, so it drops nothing.

**The job.** After each attempt, a failed one included, the service calls `invalidateUser` for the user of the rule, outside the database transaction. A process that found the work already done by another one drops its old numbers this way too.

A read that began before the commit can today write its old result after `invalidateUser`, and the dashboard shows it for five minutes. `getOrCompute` therefore takes the map of the user before it computes, and writes into that map: `invalidateUser` removes the map, so the late result is lost.

Limit, unchanged by this story: the cache is per process. With two API processes, one that did not see the date as due keeps its numbers until they expire (five minutes), as it does today for every change made through the other one. The local runtime has one process. The delta and `apps/api/AGENTS.md` name this limit.

## 8. A connection lost while it is in use

`pg-pool` keeps an `error` listener on a client only while the client is idle. drizzle's `transaction` checks a client out and adds none, so a connection that Postgres ends during a transaction emits `error` without a listener, and Node ends the process. No `catch` sees it, and `pool.on('error')` covers idle clients only.

`logPoolErrors` therefore also registers `pool.on('connect', …)` and gives each new client an `error` listener that stays for its whole life and does nothing. It must not log: for an idle client it runs next to the listener of the pool, and `docs/specs/operations/spec.md` asks for exactly one line there. Nothing is lost for a client in use, because its running or next query fails, and the caller handles that error. On release the pool removes the dead client.

It belongs in `logPoolErrors`, because each pool that lives as long as the process needs both listeners, the one of better-auth too.
