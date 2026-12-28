# Tasks

Story: #373

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction, "job" is the background work that creates its transactions. The decisions are in `design.md`.

Files that change:

- `packages/shared/config/src/api-limits/recurring-transaction.ts`: the statuses
- `apps/api/src/database/`: `schemas/recurring-transactions.ts`, a new migration
- `apps/api/src/modules/recurring-transactions/`: `find-next-recurring-date.ts` (the last date), `recurring-transactions.{controller,service,repository}.ts`, `recurring-transaction-dates.service.ts`, `dtos/recurring-transaction-response.dto.ts`, new `dtos/find-recurring-transactions-query.dto.ts`; their specs
- `apps/api/src/shared/constants/openapi-enum-name.ts`
- `apps/api/test/integration/`: new `pause-recurring-transactions.integration.spec.ts` and `recurring-last-date-migration.integration.spec.ts`; `recurring-transactions.integration.spec.ts`; `test/helpers/` for helpers that move
- generated: `packages/shared/core/src/api-contract/`, `packages/adapters/backend-api/src/generated/`
- docs: `apps/api/AGENTS.md`, the living spec `recurring-transactions`, this folder

One migration, no new dependency, no new environment variable. The `BackendApi` port does not change: its first user comes with the screens.

## Proof of each behaviour

All paths are under `apps/api/`. `pause` is `test/integration/pause-recurring-transactions.integration.spec.ts` (Postgres, fixed date), `http` is `test/integration/recurring-transactions.integration.spec.ts` (Postgres), `dates` is `src/modules/recurring-transactions/recurring-transaction-dates.service.spec.ts`, `service` is `src/modules/recurring-transactions/recurring-transactions.service.spec.ts`, `dto` is `src/modules/recurring-transactions/dtos/find-recurring-transactions-query.dto.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `pause`; `dates` | 3.1, 4.1 |
| B2 | `pause`, also with a transaction that is refused; `dates` | 3.1, 4.2, 4.3 |
| B3 | `pause`; `dates` | 3.2, 4.4, 4.5 |
| B4 | `pause` | 4.6 |
| B5 | `pause` | 4.7 |
| B6 | `pause`; `service`; `http` for the 404 | 3.1, 3.2, 3.4, 4.8, 5.2 |
| B7 | `pause`; `dates` | 3.3, 4.9 |
| B8 | `pause` and `http`; `dto` | 2.4, 4.7, 5.1 |

Acceptance criteria with a proof of their own: A2 is step 4.4; A3 is step 4.7; A4 is step 6.1 and the CI job `client-drift`; A5 is step 7.2.

## 1. The last date of a rule and the migration

- [x] 1.1 `find-next-recurring-date.spec.ts`: `findLastRecurringDate` gives `null` without an end date; the end date itself when it is a date of the rule; the date before it otherwise (every 2 weeks from 2026-12-21 to 2027-01-10 gives 2027-01-04); the start date when the end comes before the second date; 2027-02-28 for a monthly rule from 2027-01-31 to 2027-02-28 and also to 2027-03-30; 2029-02-28 for a yearly rule from 2028-02-29 to 2029-12-31. Then write it next to `findNextRecurringDate`, with the same rhythm.
- [x] 1.2 Schema: `is_paused` (`boolean`, not null, default `false`), `last_date` (`date`, null) and the check of `design.md` §2. Run `db:generate` and add the backfill of `design.md` §2 to the generated file, between the new column and the check.
- [x] 1.3 `recurring-last-date-migration.integration.spec.ts`: apply the migrations before the new one, insert rules directly, apply the rest. The rules are at least the cases of 1.1, for every interval, plus one without an end date. Each `last_date` equals what `findLastRecurringDate` gives for the row, every rule is not paused, and the other columns are unchanged. `import-key-migration.integration.spec.ts` shows how to stop before a migration; move that helper to `test/helpers/` and give it the tag, instead of a copy.
- [x] 1.4 The repository writes `last_date` in `create` and `update`, from the values it stores. `insertEndedRule` in `http` sets `last_date` and `last_created_date` to its last date, as the job would have left them.

## 2. The status

- [x] 2.1 `@supertool/config`: `RECURRING_TRANSACTION_STATUS` (`active`, `paused`, `finished`), its list and its type; `OPENAPI_ENUM_NAME.recurringTransactionStatus`.
- [x] 2.2 The status expression of `design.md` §3, once, in the repository. Every read for an answer and the lock of a rule take `today` and select it; `findAllByUserId` also takes an optional status and filters with it in SQL. Its proof is 4.7.
- [x] 2.3 `status` in `RecurringTransactionResponseDto`, and a description of `nextDate` that names the pause. `service`: the answer holds the status that the repository gives and holds neither `lastCreatedDate` nor the new columns; a paused rule has the next date `null`; the total is the number of rules that the repository gives. `create` and `update` answer with the rule as it is after its last write (`design.md` §4).
- [x] 2.4 `dto`: accepts each status, no status, and a status together with `page` and `limit`; refuses `unknown`, an empty text and two statuses, with a message that names `status`. Then write the DTO as a subclass of `PaginationQueryDto` and use it in `GET /`.

## 3. Pause and resume

- [x] 3.1 `dates`, pause, with a mocked repository and given moments:
  - the due dates of an active rule are inserted, then the pause is stored;
  - when the last date was created by this, the pause is not stored;
  - an insert that fails leaves the pause unstored, and the error reaches the caller;
  - a paused rule writes nothing; a finished one writes nothing and is reported as finished; one that is not found is reported as not found;
  - the cache of the user is dropped after the end of the database transaction when a transaction was created, and not when none was.
- [x] 3.2 `dates`, resume, the same way: the pause is taken away and `last_created_date` becomes yesterday when it was older or `null`, and stays when it is today or later; then today is created when it is a date of the rule and open. An active, a finished and an unknown rule as in 3.1; the cache as in 3.1.
- [x] 3.3 `dates`, a paused rule elsewhere: `findDueRuleList` leaves it out; a rule that is paused when the job has its lock gets no transaction, although the job found it active before; `changeRule` creates nothing for it before or after the change; `deleteRules` deletes it without a transaction.
- [x] 3.4 `service` and the controller spec: `POST :id/pause` and `POST :id/resume` answer 200 with `AuthGuard` and `NulFreePipe`, and have their answers 400, 401, 404 and 409 in the contract. Not found is a 404 `NOT_FOUND`, finished a 409 `CONFLICT`.

## 4. The dates, against Postgres

`pause-recurring-transactions.integration.spec.ts` boots the API on a fixed date without the timer of the job (`test/helpers/fixed-date-api.ts`, `recurring-rules.ts`). Rules are stored on 2026-12-28 unless a step says otherwise. Move the date with `vi.setSystemTime`; the due dates then wait until `runCheck`.

- [x] 4.1 B1: a daily rule is paused on the day it is stored. The answer is 200 with `paused` and the next date `null`, and `GET /:id` gives the same body. A check on 2026-12-30 creates nothing.
- [x] 4.2 B2: a daily rule from 2026-12-29 with nothing created, paused on 2026-12-30: 29 and 30 December exist, and the status is `paused`. The same with the end date 2026-12-30: both exist, and the answer is 200 with `finished`. The summary of the month, read before the pause, holds the expenses on the next read.
- [x] 4.3 B2, a refused transaction (`refuseAmount`): the pause answers 500, no transaction exists, and the rule is still `active`. Without the trigger the same request succeeds, and each date exists once.
- [x] 4.4 B3 and A2: a rule every 2 weeks from 2026-12-28, paused on 2026-12-30 and resumed on 2027-01-20, three weeks later. The answer is 200 with `active` and the next date 2027-01-25, and the only transaction is the one of 2026-12-28.
- [x] 4.5 B3, today is a date:
  - a daily rule is paused on 2026-12-28 and resumed on 2027-01-05: the only new transaction is 2027-01-05, it exists once the answer is there, and the next date is 2027-01-06;
  - a pause and a resume on the day whose transaction exists add none, also after the user has deleted it;
  - a refused transaction answers the resume with 500, and the rule is still `paused`;
  - with the end date 2027-01-05 the resume answers 200 with `finished`.
- [x] 4.6 B4: a daily rule is paused on 2026-12-28. A real start of the API (`startApi`) on 2026-12-31 creates nothing. After a resume on 2027-01-02 another start on 2027-01-03 creates only 2027-01-03, so the dates are 2026-12-28, 2027-01-02 and 2027-01-03.
- [x] 4.7 B5, B8 and A3, each read by its id and through the three filters, whose data and total agree with it:
  - a paused daily rule with the end date 2027-01-05 is `paused` on 2027-01-05 and `finished` on 2027-01-06, with no request that changes it;
  - a paused monthly rule from 2026-12-28 with the end date 2027-02-10 is `finished` on 2027-01-29, before its end date;
  - a paused rule that has created today gets today as its end date: `finished`. One for which today is still open gets the same end date: `paused`;
  - an active daily rule with the end date 2026-12-29 is `active` on 2026-12-30 while 29 December waits, and `finished` after the check.
- [x] 4.8 B6: a second pause and a resume of an active rule answer 200 and leave the row as it was, `updated_at` included; an active rule with a due date keeps it uncreated on a resume. A pause and a resume of a finished rule, once an active one and once a paused one, answer 409 `CONFLICT`, and the row is unchanged.
- [x] 4.9 B7: a change of every value of a paused rule to one that has today as a date answers `paused` with the next date `null` and creates nothing, also at a check on the next day. A later end date makes a finished rule `active`, a finished paused one `paused`, and a rule that its pause finished (4.2) `active`.
- [x] 4.10 At the same moment: the test holds the row of a rule with due dates (`holdRule`), starts the check and the pause, waits with `waitForBlockedConnections` until both wait, and releases the row. Each due date exists once, the rule is `paused`, and a check on the next day adds nothing. The order of the two is free.

## 5. Over HTTP, against Postgres

`http` fakes no clock: use start dates in 2099, as its other tests do.

- [x] 5.1 B8: a user has more active rules than one page holds, a paused and a finished one. Each filter gives only its rules, in the order of the list, over all pages, with their number as the total; without a filter all are there, the ones without a next date last. A filter without a match is 200 with no rules and the total 0. A rule of another user is in none. `status=unknown` answers 400 with `VALIDATION_ERROR`. A stored, a read and a changed rule each have the status.
- [x] 5.2 B6: a pause and a resume of an unknown rule and of one of another user answer 404, and the foreign rule is unchanged. U+0000 in `:id` answers 400. Extend the 401 test with both endpoints.

## 6. The contract, docs and archive

- [x] 6.1 `pnpm generate:client`; commit the result. It adds two operations, the field `status`, the query `status` and the type of the status.
- [x] 6.2 `apps/api/AGENTS.md`: the line on the next date (the list filters by status in SQL, sorts and cuts in the service) and the section on the background job (`is_paused`, `last_date` and who writes it, the one home of the status, pause and resume as database transactions, a resume closes the dates before today).
- [x] 6.3 Apply the delta to `docs/specs/recurring-transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-pause-resume-recurring-status/`.

## 7. Gates and PR body

- [x] 7.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [x] 7.2 `pnpm gates` is green on the last commit of the branch.
- [x] 7.3 Hand over for the PR body, in the report of the phase: the migration (risky path, the owner merges), the drift class of the generated client and a true `Knowledge delta:` line.
