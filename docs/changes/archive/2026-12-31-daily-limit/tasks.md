# Tasks

Story: #468

## Proof of each behaviour

`limit` is `apps/api/test/integration/daily-limit.integration.spec.ts`, against a real Postgres with a clock that the test sets. `button` is `packages/features/src/diary-manage/ui/DailyLimitButton.test.tsx`, `screen` is `packages/surfaces/src/diary/ui/DiaryScreen.test.tsx`, `e2e` is `apps/e2e/src/specs/diary.spec.ts`: "shows what is left and then what is over it".

| Behaviour | Proof |
|---|---|
| B1 | `screen`: "opens an empty today ...", "sets the limit of today ..."; the older tests of `e2e` record without a limit |
| B2 | `limit`: "starts today ..."; `button`: "sets the first limit ..."; `e2e` |
| B3, B4 | `compare-with-limit.test.ts`; `screen`: "compares ... kcal with the limit of the day"; `e2e` |
| B5 | `limit`: "keeps the old limit on the days before a change", "is replaced by a second one on the same day" |
| B6 | `limit`: "compares a past day with its own limit ..."; the limit is read with every day, so a correction or a deletion cannot change it |
| B7 | `limit`: "starts today ..."; `screen`: "shows the day of the address ..."; `e2e` |
| B8 | `screen`: "shows the limit of a past day, but does not let it change" |
| B9 | `limit`: "refuses ... and keeps the old limit"; `button`: "says why ..."; `set-daily-limit-action.test.ts` |
| B10 | `button`: "keeps the typed value ...", "stays open while the request runs ..."; `delete-account.integration.spec.ts` |

Acceptance criterion 2 is `limit`: "keeps the old limit on the days before a change". Two requests at the same moment: `limit`: "is stored once by requests at the same moment".

## Decisions

- `daily_calorie_limits` has one row per person and first day. The limit of a day is the row with the latest first day that is not after it.
- The unique key and `ON CONFLICT DO UPDATE` keep one row for requests at the same moment.
- `PUT /daily-limit` takes no date: a limit starts today only, and the API knows which day that is. The answer names it, so the page sees that midnight has passed.
- The form has no example number, so it suggests none.

## Implementation

- [x] 1. The table with its migration, the endpoint, the limit of a day.
- [x] 2. The port, the action, the summary of the day and the form.
- [x] 3. Stories, e2e and the living docs.
