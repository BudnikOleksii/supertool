# The API changes a recurring transaction and deletes one or several

Depends on: 03-create-due-transactions

## What

A signed-in user can change every value of a recurring transaction (rule) and delete rules through the API. Both act on future dates only: the transactions that a rule has already created stay as they are.

## Behaviour

1. `PATCH /api/v1/recurring-transactions/:id` with a full set of valid values stores them and answers with the rule and its new next date. The same rules hold as for a new rule: 400 for a value that is not valid, 404 for an unknown category, 422 for a category of the other type.
2. After a change the next date is the nearest date of the changed rule from today on for which the rule has not created a transaction yet. When it is today, today's transaction exists once the request is answered.
3. When the rule has already created today's transaction, a change on the same day does not create a second one, also when the user has deleted the first.
4. A change may leave the rule without a next date, for example with an end date in the past. It then creates nothing more. A later change with a later end date gives it a next date again; dates between the two are not created.
5. When a date of the rule is due but not created yet at the moment of a change or a delete, its transaction is created first, with the old values. When that fails, the request fails with an error, and no rule is changed or deleted, also in a bulk delete; the user can try again.
6. `DELETE /api/v1/recurring-transactions/:id` deletes the rule and answers 204. Its created transactions stay, and no new ones appear.
7. `POST /api/v1/recurring-transactions/bulk-delete` with 1 to 100 ids deletes these rules and answers with the number of deleted rules and the list of ids that were not found. More than 100 ids, or none, are answered with 400, and nothing is deleted.
8. A rule of another user is treated as unknown: 404 for a change or a delete, "not found" in a bulk delete. It is not changed.

## Acceptance criteria

1. Each behaviour has a test; behaviours 3, 5 and 7 have an integration test against Postgres, also for a due transaction that cannot be created.
2. A test shows that the created transactions have the same values before and after a change and a delete of their rule.
3. A change or a delete at the same moment as the background job creates no date twice.
4. The generated API client is up to date.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Pause and resume: `05-pause-resume-and-status-api`.
- The screens: `07-recurring-form`, `08-pause-resume-delete-in-list` and `09-bulk-delete-in-list`.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- The bulk delete of transactions is the example for the answer and the limit: `bulkDelete` in `apps/api/src/modules/transactions/transactions.service.ts`, `packages/shared/config/src/api-limits/transaction-bulk.ts`.
