# Tasks

Story: #465

## Proof of each behaviour

`diary` is `apps/api/test/integration/food-diary.integration.spec.ts`, against a real Postgres and with a fixed clock. The unit specs are in `apps/api/src/modules/food-diary/`.

| Behaviour | Proof |
|---|---|
| B1 | `diary`: "records ... of ... as ... kcal" |
| B2 | `calculate-entry-calories.spec.ts`; `diary` stores the results |
| B3 | `diary`: "records one-off food without a dish" |
| B4 | `diary`: "answers with the entries in the order of the recording", "keeps the days apart" |
| B5 | `diary`: "corrects a quantity ...", "changes the calories and the name of one-off food", "refuses a change that does not fit the entry ..." |
| B6 | `diary`: "deletes only the named entry ..." |
| B7 | `diary`: "keeps an entry as it was ...", "corrects a quantity with the old calories ..." |
| B8 | `food-diary.service.spec.ts`: "takes today from the time zone ..."; `diary`: "refuses to read the day ..." |
| B9 | `diary`: "refuses a wrong new entry and stores nothing"; `find-quantity-problem.spec.ts` |
| B10 | `diary`: "answers 404 ...", also for a dish that is deleted at the same moment, "answers 401 ..."; `delete-account.integration.spec.ts` |

## Decisions

- An entry holds a copy of the name, the measure and the calories of its dish. The link `dish_id` only says which dish it was: the diary will order the dishes by it (`07-record-dishes`).
- The quantity is a JSON number and a `numeric` column. `decimal.js` calculates from its decimal digits, so 1.15 is exact.
- The bounds of a quantity depend on the measure, so the service checks them after it has read the dish or the entry.
- An empty name removes the name of one-off food; `null` is refused, as in the other DTOs.
- `getDateInTimeZone` moved from the recurring transactions to `apps/api/src/shared/dates/`.

## Implementation

- [x] 1. The bounds in `@supertool/config`, the table and its migration.
- [x] 2. The module `food-diary` and its tests.
- [x] 3. The generated client and the living docs.
