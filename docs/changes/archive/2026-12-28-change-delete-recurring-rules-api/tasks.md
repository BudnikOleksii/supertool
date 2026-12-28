# Tasks

Story: #372

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `apps/api/src/modules/recurring-transactions/`: `recurring-transactions.{controller,service,repository}.ts`, `recurring-transaction-dates.service.ts`; new `dtos/update-recurring-transaction.dto.ts` and `dtos/bulk-delete-recurring-transactions.dto.ts`; their specs
- `apps/api/src/shared/dtos/`: `bulk-delete-response.dto.ts` and `bulk-delete-failure.dto.ts`, moved from `apps/api/src/modules/transactions/dtos/`; the imports in `apps/api/src/modules/transactions/transactions.{service,controller}.ts`
- `apps/api/test/integration/`: new `change-recurring-transactions.integration.spec.ts`; `recurring-transactions.integration.spec.ts`; `due-transactions.integration.spec.ts` only when helpers move out of it
- generated: `packages/shared/core/src/api-contract/`, `packages/adapters/backend-api/src/generated/`
- docs: `apps/api/AGENTS.md`, the living spec `recurring-transactions`, this folder

No migration, no new dependency, no new environment variable. The `BackendApi` port does not change: its first user comes with the screens.

## Proof of each behaviour

All paths are under `apps/api/`. `change` is `test/integration/change-recurring-transactions.integration.spec.ts` (Postgres, fixed date), `http` is `test/integration/recurring-transactions.integration.spec.ts` (Postgres), `dates` is `src/modules/recurring-transactions/recurring-transaction-dates.service.spec.ts`, `service` is `src/modules/recurring-transactions/recurring-transactions.service.spec.ts`, `dto` is the spec next to each new DTO.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `http`; `dto`; `service` for the order of the checks | 1.2, 2.4, 3.1, 3.2 |
| B2 | `change`; `dates` | 2.2, 4.1, 4.2 |
| B3 | `change`; `dates` | 2.2, 4.3 |
| B4 | `change`; `dates` | 2.2, 4.4 |
| B5 | `change`, for a change, a delete and a bulk delete, each also with a transaction that is refused; `dates` | 2.2, 2.3, 4.5, 4.6 |
| B6 | `change` | 4.7 |
| B7 | `http`; `dto` for the limits | 1.3, 3.3 |
| B8 | `http` | 3.4 |

Acceptance criteria with a proof of their own: A2 is step 4.7; A3 is step 4.8; A4 is step 5.1 and the CI job `client-drift`; A5 is step 6.2.

## 1. The DTOs

- [x] 1.1 Move `BulkDeleteResponseDto` and `BulkDeleteFailureDto` to `src/shared/dtos/` (`design.md` §4). The existing tests of the transactions stay green without a change of what they expect.
- [x] 1.2 `update-recurring-transaction.dto.spec.ts`: accepts a full set of values, and one without `note` and `endDate`; refuses a missing `amount`, a wrong `step`, `endDate: null`, U+0000 in `note`, and an end date before the start date (the rule on the class, which the subclass has to inherit), each with a message that names the field. Then write the DTO as a subclass of `CreateRecurringTransactionDto`.
- [x] 1.3 `bulk-delete-recurring-transactions.dto.spec.ts`, like `bulk-delete-transactions.dto.spec.ts`: accepts 1 and 100 ids; refuses none, 101, one id twice, a value that is not a text, and U+0000 in an id. Then write the DTO.

## 2. The services

- [x] 2.1 Repository: lock the rules of a user among given ids, `ORDER BY id`, `FOR UPDATE`, without joins; store the new values of a rule together with `updated_at` and `last_created_date`; delete rules by ids and user.
- [x] 2.2 `dates`, change, with a mocked repository and given moments:
  - the due dates are inserted with the values of the locked row before the new values are stored;
  - `last_created_date` becomes yesterday when it was older or `null`, and stays when it is today or later; yesterday is the day in `APP_TIME_ZONE` (2026-12-31T22:30:00Z gives 2026-12-31 in Kyiv and 2026-12-30 in New York);
  - today is created with the new values when it is a date of the changed rule and not closed;
  - a rule that is not found gives `null` and writes nothing;
  - the cache of the user is dropped after the end of the database transaction when a transaction was created, and not when none was.

  Then write the method over the steps of `design.md` §2. The two uses that exist, the job and `createRule`, keep their behaviour and their tests.
- [x] 2.3 `dates`, delete: the due dates of every found rule are inserted before the delete; the result holds the ids that were deleted; an insert that fails leaves the delete uncalled and the error reaches the caller; the cache as in 2.2.
- [x] 2.4 `service`, with a fixed clock: the order of the checks of a change (`design.md` §3): an unknown rule with an unknown category or one of the wrong type is a 404 for the rule; an unknown category is a 404 for the category; the wrong type is `CATEGORY_TYPE_MISMATCH`, also for a rule without a date left; a refused change never reaches the dates service. A rule that disappears between the check and the lock is a 404. A change without a date left answers with the next date `null`. A delete of no found rule is a 404; the bulk delete lists the ids that were not found with `NOT_FOUND`, in the order of the request. The answer does not hold `lastCreatedDate`.
- [x] 2.5 The three endpoints with the controller spec: `PATCH :id` (200), `DELETE :id` (204), `POST bulk-delete` (200), each with `AuthGuard`, `NulFreePipe` on `:id`, and its error answers in the contract, 400 included.

## 3. Over HTTP, against Postgres

`http` fakes no clock: use start dates in 2099, as its other tests do.

- [x] 3.1 B1: change every value of a rule, the type and the category included. The answer is 200 with the new values, the amount as a text with two decimals, the new category and its parent, and the new next date; `createdAt` is the old one. `GET /:id` answers with the same body. A change without `note` and `endDate` gives `""` and `null`.
- [x] 3.2 B1: one request per kind of wrong value answers 400 with the name of the field; an unknown category and one of another user answer 404; a category of the other type answers 422 with `CATEGORY_TYPE_MISMATCH`. After each the rule is the same as before. Also U+0000 in `:id` for the change and the delete.
- [x] 3.3 B7: a bulk delete of two own rules and one unknown id answers 200 with `deletedCount: 2` and the unknown id in `failedList`; a third rule of the user stays. 100 ids are accepted. None, 101 ids and one id twice answer 400, and every rule is still there.
- [x] 3.4 B8: a change and a delete of a rule of another user answer 404; a bulk delete of an own rule and the foreign one deletes the own one and lists the other as not found. The foreign rule is unchanged. Extend the 401 test with the three endpoints.

## 4. The dates, against Postgres

`change-recurring-transactions.integration.spec.ts` boots the API on a fixed date, without the timer of the job, as `due-transactions.integration.spec.ts` does; read the notes on it in `docs/ai/knowledge/testing.md`. Move the helpers that both specs need to `test/helpers/` instead of copying them. A request takes its "today" from the clock, so move it with `vi.setSystemTime` after the rule is stored; without the timer the due dates then wait. After each change of 4.1 to 4.4, also run the check of the job on the same day: it must add nothing.

- [x] 4.1 B2, today: on 2026-12-28 change a rule that starts in 2099 to a monthly one from 2020-12-28 with another amount. The answer has the next date 2027-01-28, and the transaction of 2026-12-28 with the new amount exists once the answer is there. The summary of the month, read before the change, holds it on the next read.
- [x] 4.2 B2, the rhythm: a monthly rule from 2026-12-05, stored on 2026-12-28, creates 2027-01-05. On 2027-01-15 its start date changes to 2026-12-10. The next date is 2027-02-10, and the transaction of 2027-01-10 does not exist. It fails without `design.md` §1.
- [x] 4.3 B3: a daily rule has created today's transaction. Change its amount on the same day: no second transaction, and the next date is tomorrow. The same after the user has deleted the transaction.
- [x] 4.4 B4: a daily rule from 2026-12-20, stored on 2026-12-28, has created that day. On the same day its end date becomes 2026-12-27. The answer is 200 with the next date `null`, and a check on 2027-01-02 creates nothing. On 2027-01-05 the end date becomes 2027-01-10: the only new transaction is 2027-01-05, and the next date is 2027-01-06.
- [x] 4.5 B5: a daily rule from 2026-12-29 with nothing created. On 2026-12-30:
  - a change of the amount, the category and the note creates 29 and 30 December with the old values, and the next date is 2026-12-31;
  - a delete answers 204, and both transactions exist;
  - a bulk delete of two such rules does this for both.
- [x] 4.6 B5, a refused transaction (the trigger of the test on the amount): a change, a delete and a bulk delete of three rules whose second one is refused each answer 500. No transaction exists, no rule is changed or deleted, in the bulk delete the first and the third included. Without the trigger the same request succeeds, and each date exists once.
- [x] 4.7 B6 and A2: read the whole rows of the created transactions, one of them changed by the user. They are the same after a change of every value of the rule, after its delete, and after a check on a later day. After the delete `GET /:id` answers 404 and no new transaction appears.
- [x] 4.8 A3: the test holds the row of a rule with due dates, starts the check of the job and the request, waits with `waitForBlockedConnections` until both wait, and releases the row. Each due date exists once, for a change and for a delete; the change is stored, and the deleted rule is gone. The order of the two is free, so do not expect one.

## 5. The contract, docs and archive

- [x] 5.1 `pnpm generate:client`; commit the result. It only adds the three operations and the two request types; `BulkDeleteResponseDto` and `BulkDeleteFailureDto` stay as they are.
- [x] 5.2 `apps/api/AGENTS.md`, the section on the background job: the wider meaning of `last_created_date` (every date up to it is closed, created or skipped by a change); a change and a delete lock the rule, create its due dates with the old values and then write, all in one database transaction. A later story that skips dates sets the same column.
- [x] 5.3 Apply the delta to `docs/specs/recurring-transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-change-delete-recurring-rules-api/`.

## 6. Gates and PR body

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [x] 6.2 `pnpm gates` is green on the last commit of the branch.
- [x] 6.3 Hand over for the PR body, in the report of the phase: the drift class of the generated client (`additive-only` is expected) and a true `Knowledge delta:` line.
