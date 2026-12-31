# A person sets a daily calorie limit and sees how much is left

Depends on: 06-day-screen

## What

A person sets their own daily limit in the diary and sees on every day how much is eaten and how much is left, or by how much the limit is exceeded. A new limit counts from today on, so past days keep the limit that they had. The tool never suggests a number.

## Behaviour

1. Without a limit the diary of today shows the total and offers to set a limit. Recording works without one.
2. When the person saves a limit, it applies from today on, and the page shows it at once.
3. A day with a limit shows the total, the limit and what is left, for example "1400 of 2000 kcal, 600 left". When the total is exactly the limit, the day shows "0 left" and counts as within the limit.
4. When the total is higher than the limit, the day shows by how much, for example "150 kcal over the limit". The difference does not depend on colour alone.
5. When the person changes the limit, the new one applies to today and to the days after it. All days before today keep theirs. A second change on the same day replaces the first one.
6. A past day is compared with the limit that was in force on it, also when food is added, corrected or deleted there later.
7. A day before the first limit shows its total and "No limit", without a judgement and without an offer to set one.
8. The limit is set and changed on today only. On a past day it is shown, but cannot be changed.
9. A limit that is not a whole number from 1 to 10000 is refused: the field says why and no request is sent, and the API answers such a request with 400 and `VALIDATION_ERROR`.
10. When the save fails, a message says so, the typed value stays and the old limit stays in force. Deleting an account deletes its limits.

## Acceptance criteria

1. Each behaviour has a test. Behaviours 2, 5, 6 and 7 are tested against a real database, with a clock that the test sets.
2. A test sets a limit, changes it two days later, and reads the days before the first limit, between the two and after the second.
3. An e2e test sets a limit, records food up to the limit and then above it, and sees "0 left" and then the exceeded amount.
4. The day and its limit come in one answer of the API (`GET /api/v1/diary-days/:date`), which says "no limit" with `null`, not with 0.
5. "Today" is the day in the time zone of the API, also for the start of a limit.
6. Every text exists in English and in Ukrainian. No text suggests a limit or judges the person.
7. New components have their stories in Storybook, and the page was looked at in both themes, on a wide and on a narrow screen.
8. The generated client is up to date, and `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The week: `09-week`.
- Removing a limit, a limit for single weekdays, a limit that starts on another day, reminders near the limit: not planned in the first version.

## Notes

- Capability: `docs/specs/food-diary/spec.md`.
- Risky paths: a migration in `apps/api/src/database/migrations/` and `openapi.json`, so the pull request waits for the owner.
- One value on the account is not enough, because past days keep their limit: the limits are stored with the day from which they apply, at most one per person and day.
- Two requests at the same moment for the same day must leave one limit, not an error.
