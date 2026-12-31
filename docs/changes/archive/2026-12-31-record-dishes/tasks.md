# Tasks

Story: #467

## Proof of each behaviour

`dishes` is `packages/features/src/diary-manage/ui/RecordDishes.test.tsx`, `actions` is `api/record-dish-actions.test.ts` of the same slice, `e2e` is `apps/e2e/src/specs/diary.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `dishes`: "the ways to record"; `RecordFoodForm.test.tsx` for the plain calories |
| B2 | `dishes`: "shows its name and calories ..."; `fetch-dish-choice.test.ts`: "reads every page ..." (acceptance criterion 5) |
| B3 | `apps/api/test/integration/most-recorded-dishes.integration.spec.ts`, against a real Postgres with a fixed clock; `dishes.service.spec.ts`: "counts the entries of today ..." |
| B4 | `dishes`: "decides about the quantity ...", "has no quantity in advance ..."; `calculate-entry-calories.test.ts` |
| B5 | `dishes`: "is recorded, and the form is ready ..."; `e2e`: "are recorded three in a row ..." |
| B6 | `dishes`: "is recorded with one save ..."; `actions`: "stores the dish and records it"; `e2e`: "can be added in the diary ..." |
| B7 | `dishes`: "is chosen with its quantity when only the dish was stored"; `actions`: "names the stored dish ..." |
| B8 | `dishes`: "start with the calories ..."; the story `RecordFoodForm` |
| B9 | `dishes`: "leaves the form ..."; `actions`: "refreshes the list ..."; `e2e`: "that are deleted in another tab ..." |
| B10 | `dishes`: "is asked for ...", "keeps its quantity ...", "keeps the typed values ...", "has the bounds ..."; `RecordFoodForm.test.tsx`: "sends one request for a double click" |

Acceptance criterion 4: the preview and the API use one function. `e2e` compares both for 85 kcal per 100 g and 150 g, which is 127.5.

## Decisions

- The calculation moved to `@supertool/core` and has no dependency there: the quantity has at most two decimals, so it is counted in whole hundredths and the result is exact.
- `mostRecorded` is an order of `GET /dishes`, not an endpoint of its own: the search and the pages stay the same. The latest entry is the one with the latest day, then the latest recording.
- The page reads all dishes at once, 100 per request, and searches in the browser, so the field answers without a request.
- "New dish" is a third way next to the dish and the calories. It leads back to "Dish" after the save, because the next dish is usually in the list.
- When the entry of a new dish fails, the action names the stored dish. The form holds it until the next save, also when the refreshed list does not have it yet.
- `Combobox` options can have a `description`; the search looks at the label only.

## Implementation

- [x] 1. The shared calculation and the order in the API, the generated client.
- [x] 2. The reader, the two actions and the forms.
- [x] 3. Stories, e2e and the living docs.
