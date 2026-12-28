# Due recurring transactions are created by themselves, each exactly once

Depends on: 01-create-and-read-rules-api

## What

A recurring transaction (rule) stored in the API now creates ordinary transactions. While the API runs, each transaction appears on its date. When the API was off, it creates every missed one at its next start. A start date in the past only sets the rhythm: nothing is created for the time before the rule was stored. The user confirms nothing.

## Behaviour

1. When a date of a rule begins in the configured time zone of the API and the API runs, the transaction exists at most five minutes later. It has that date and the type, amount, currency, category and note of the rule.
2. When a rule is created whose next date is today, today's transaction exists once the request is answered.
3. When the API starts after dates of a rule have passed, it creates one transaction for each missed date, with that date. A missed date is a date of the rule from the day on which the rule was stored, that day included, in the configured time zone. A date before that day is never created, whatever the start date is: a monthly rule stored on 2026-12-28 with the start date 2020-01-05 creates its first transaction for 2027-01-05. This starts with the API and does not wait for a request.
4. After a transaction is created, the next date of the rule is the following date, or none when the end date leaves no other.
5. Each date of a rule is created exactly once, also when the API stops in the middle of the work, when it restarts, and when two API processes do the work at the same moment.
6. A created transaction is an ordinary one: the lists, the dashboard and the export show it, and it can be changed and deleted. The dashboard shows it on the next read, without old cached numbers.
7. When the user changes or deletes a created transaction, the rule does not change and the transaction is not created again.
8. When the work fails for one rule, the other rules are still done, the error is logged with the id of the rule and without its amount and note, and the rule is tried again at the next check. The API does not stop.

## Acceptance criteria

1. Each behaviour has a test. Behaviours 3, 5 and 6 have an integration test against Postgres.
2. No test waits for real time to pass: the current time is given to the code.
3. A test creates the missed dates of a monthly rule from the 31st over a February.
4. A test stores a rule with a start date years ago: it creates nothing for the time before the rule was stored, neither at once nor after a restart, and a date missed after that day is created.
5. Stopping the API leaves no timer or database connection open.
6. `apps/api/AGENTS.md` describes the background job.
7. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- What a change, a delete or a pause of the rule does to due dates: `04-change-and-delete-rules-api` and `05-pause-resume-and-status-api`.
- A mark on a transaction that a rule created it: not planned.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- Rules can exist before this story is merged, because story 01 already stores them. Behaviour 3 holds for them too: their dates since the day they were stored are created at the first start.
- The transaction and the new next date of the rule have to be stored together. The later stories also need to know the last date that was created, because an edit on the same day must not create it twice.
- Risky path: a migration, if this story needs another column; the pull request then waits for the owner.
- The analytics cache is in the memory of the process: `apps/api/src/modules/analytics/analytics-cache.service.ts` (`invalidateUser`).
- The API has no scheduler today. DEBT-08 names `@nestjs/schedule`. A new dependency needs an exact version.
- The job must not run while `apps/api/src/emit-openapi.ts` builds the OpenAPI document.
