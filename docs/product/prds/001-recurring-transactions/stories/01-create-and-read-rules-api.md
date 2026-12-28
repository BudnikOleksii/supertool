# The API stores a recurring transaction and tells its next date

## What

A signed-in user can store a rule for a repeating transaction, such as "rent, 15000.00 UAH, monthly on the 5th", and read it back through the API. A rule has a type, an amount, a currency, a category, an optional note, a start date, an interval (day, week, month or year), a step "every N" and an optional end date. The API calculates the next date of the rule. This story creates no transactions from a rule.

## Behaviour

1. `POST /api/v1/recurring-transactions` with valid values stores the rule and answers 201 with it, its category and its next date.
2. The next date is the nearest date of the rule from today on, today included. A start date in the past only sets the rhythm.
3. The dates of a rule are counted from its start date: every N days, weeks, months or years. When a month has no such day, its last day is used, and later months use the original day again: monthly from 2027-01-31 gives 2027-02-28 and then 2027-03-31. Yearly from 2028-02-29 gives 2029-02-28.
4. The end date is the last day on which a date can fall. Without an end date the rule has no end.
5. "Today" is the current day in the time zone that the start-up configuration of the API names, by default `Europe/Kyiv`. With a time zone that does not exist the API does not start, and the error names the variable.
6. A request with a value that is not valid is answered with 400 and `VALIDATION_ERROR`, and nothing is stored: an amount that is not a positive string with at most two decimals, an unknown type, currency or interval, a step that is not a whole number from 1 to 99, a date that is not a calendar date, an end date before the start date, or a text with U+0000.
7. A category that is not one of the user's is answered with 404. A category of the other type, and a rule that has no date left from today on, are answered with 422 and `UNPROCESSABLE_ENTITY`; the `details` of the error name which of the two it is. Nothing is stored.
8. `GET /api/v1/recurring-transactions` answers with a page of the user's rules and the total, the nearest next date first and rules without a next date last. Rules with the same next date, or without one, have a fixed order among themselves, so that no rule repeats or is missing between two pages. `GET /api/v1/recurring-transactions/:id` answers with one rule, or 404 for an unknown rule or one of another user.
9. Deleting an account deletes its rules.

## Acceptance criteria

1. Each behaviour has a test. The date calculation has unit tests for every interval with a step above 1, short months, leap years and the end date.
2. A test shows that "today" differs between two time zones at the same moment.
3. The amount is a string in the database result, the DTOs and the generated client.
4. The new environment variable is in `turbo.json` (`globalEnv`) and `docker/docker-compose.yml`, and has a default, so an existing setup starts without it.
5. The generated API client is up to date.
6. `docs/modernization/decisions.md` records that a transaction date stays without a time and that "today" follows one configured time zone (row 4 of DEBT-08, T-67).
7. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Creating transactions from a rule: `03-create-due-transactions`.
- Changing and deleting a rule: `04-change-and-delete-rules-api`. Pause and status: `05-pause-resume-and-status-api`.
- Any screen: from `06-recurring-list-screen` on.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`, a new one. Add its row to §15 of `docs/architecture/target-architecture.md`. The rule about the time zone at start-up belongs to `docs/specs/operations/spec.md`.
- Risky path: a migration in `apps/api/src/database/migrations/`, so the pull request waits for the owner.
- `.claude/settings.json` denies an agent the edit of `.env*` files, and that includes `apps/api/.env.example`, where `apps/api/AGENTS.md` wants every variable listed. Do not work around it: name the missing line in the pull request, and the owner adds it.
- Follow the module `apps/api/src/modules/transactions/`: the category check, the paging limits and the currency list exist there. The limits of the step are used by the API and the form, so they live in `@supertool/config`.
- Calculate with calendar dates (`packages/shared/core/src/primitives/date/`), not with timestamps.
