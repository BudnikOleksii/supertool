# Tasks

Story: #469

## Proof of each behaviour

`api` is `apps/api/test/integration/diary-week.integration.spec.ts`, against a real Postgres with a clock that the test sets. `state` is `packages/features/src/diary-week/model/get-day-state.test.ts`, `navigation` is `packages/features/src/diary-week/ui/WeekNavigation.test.tsx`, `read` is `packages/features/src/diary-week/api/fetch-diary-week.test.ts`, `screen` is `packages/surfaces/src/week/ui/WeekScreen.test.tsx`, `e2e` is `apps/e2e/src/specs/diary-week.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `api`: "runs from Monday to Sunday ..."; `screen`: "shows the days ..."; `e2e` |
| B2 | `screen`: "shows the days with their totals and states" |
| B3 | `state`: "a past day ..." (1999, 2000 and 2001 of 2000); `api`: "has the totals and the limits ..." |
| B4 | `state`: "today ..."; `e2e` |
| B5 | `screen`: "opens the past days and today, but no closed day"; `state`: "says nothing about a closed day" |
| B6 | `navigation`; `e2e` (the reload) |
| B7 | `api`: "closes the days before the first day of the diary" |
| B8 | `api`: "refuses the week of ..."; `read`: "opens the current week ..."; `parse-week-search-params.test.ts` |
| B9 | `screen`: "opens the past days and today ..."; `e2e`: "sees the change of a day after going back" |
| B10 | `read`: "reports a week that cannot be read"; `screen`: "shows an error and no days ..." |

Acceptance criterion 3 is the first test of `api`: the week goes over the end of a year, with today on its Monday, its Friday and its Sunday.

## Decisions

- The API builds a day of the week with the function that builds the page of a day (`build-day.ts`), so both have the same total and limit.
- The API says which days are open, so the page never compares a date with "today".
- One request per week: the limit of the first days is found with the limits of the seven days, because at most seven rows can matter.
- What a day of the diary has in the browser and two slices need (the comparison with the limit, the link to a day) moved to `entities/diary-day`.

## Implementation

- [x] 1. The read of a week in the API.
- [x] 2. The port, the slice `diary-week` and the page.
- [x] 3. Stories, e2e and the living docs.
