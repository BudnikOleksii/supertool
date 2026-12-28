# The API pauses and resumes a recurring transaction and filters by status

Depends on: 04-change-and-delete-rules-api

## What

A signed-in user can pause a recurring transaction (rule), for example a subscription that is suspended, and resume it later. Dates inside a pause are skipped for good. Every rule now has a status, active, paused or finished, and the list can be filtered by it.

## Behaviour

1. `POST /api/v1/recurring-transactions/:id/pause` pauses an active rule and answers 200 with it. A paused rule has no next date and creates no transactions.
2. When a date is due but not created yet at the moment of the pause, its transaction is created first. When that was the last date of the rule, the rule is now finished, and the answer is 200 with the finished rule. When the transaction cannot be created, the request fails with an error and the rule stays active.
3. `POST /api/v1/recurring-transactions/:id/resume` makes a paused rule active and answers 200 with it. Its next date is the nearest date from today on, today included, in the rhythm of its start date. No date between the pause and today is created. When the next date is today, that transaction exists once the request is answered, unless the rule has already created it.
4. A restart of the API during or after a pause does not create the skipped dates.
5. A rule is finished when it has no date left: none of its dates from today on is still without a created transaction, and no earlier date of an active rule waits to be created. A paused rule that has created today's transaction and then gets today as its end date is finished. Finished takes precedence over paused.
6. A pause of a paused rule and a resume of an active one change nothing and answer with the rule. A pause or a resume of a rule that is already finished before the request is answered with 409 and changes nothing. An unknown rule, or one of another user, is answered with 404.
7. A change of a paused rule keeps the pause. A change that gives a finished rule new dates makes it active, or paused when it was paused before.
8. Each answer with a rule has its status. `GET /api/v1/recurring-transactions` takes an optional status; the page and the total then count only the rules with it. An unknown status is answered with 400.

## Acceptance criteria

1. Each behaviour has a test; behaviours 3, 4 and 8 have an integration test against Postgres.
2. A test pauses a rule every 2 weeks, resumes it after an odd number of weeks, and finds it in its original rhythm.
3. A test shows that a paused rule becomes finished when its end date passes, in the answer and in the filter, without any request that changes it.
4. The generated API client is up to date.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The status filter and the buttons on the screen: `06-recurring-list-screen` and `08-pause-resume-delete-in-list`.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- Risky path: a migration for the pause, so the pull request waits for the owner.
- The status depends on today, so a stored status alone gets out of date for a paused rule. The filter has to work in the database, or the pages and the total are wrong.
