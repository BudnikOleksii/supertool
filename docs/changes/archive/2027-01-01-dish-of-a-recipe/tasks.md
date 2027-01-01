# Tasks

Story: #516

## Proof of each behaviour

`rows` is `packages/features/src/dishes-manage/ui/DishRows.test.tsx`, `form` is `DishFormProvider.test.tsx` beside it, `e2e` is `apps/e2e/src/specs/dish-of-a-recipe.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `rows`: "leads from the dish of a recipe to the recipe instead of a deletion"; `e2e` |
| B2 | `form`: "offers its name alone and says where the calories come from" |
| B3 | `e2e`; `dish-actions.test.ts`: "sends no calories ..." |
| B4 | `form`: "offers every field while the recipe does not know its calories" |
| B5 | `rows`: "leads from the dish of a recipe to the recipe instead of a deletion" |
| B6 | `form`: "explains a refused change and keeps the typed values"; `rows`: "stays open with a message for a dish that got a recipe in the meantime ..." |
| B7 | the other tests of `rows` and `form`; `dishes.spec.ts` |
| AC2 | `e2e` |

## Decisions

- A change of the name alone sends no calories. With them the API would refuse the new name when the recipe got other calories after the page was opened.
- The e2e test creates its recipe through the API, as the story asks: no page can give a recipe a yield before #517. The helper goes away with #517.

## Implementation

- [x] 1. The mark, the link and the hint in the row.
- [x] 2. The form with the name alone, and the messages about a refusal.
- [x] 3. Stories, the e2e test and the living docs.
