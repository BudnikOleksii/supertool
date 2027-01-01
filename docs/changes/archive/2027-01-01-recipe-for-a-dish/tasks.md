# Tasks

Story: #518

## Proof of each behaviour

`api` is `apps/api/test/integration/recipe-for-dish.integration.spec.ts`, `form` is `packages/features/src/recipe-form/ui/NewRecipeForm.test.tsx`, `e2e` is `apps/e2e/src/specs/recipe-for-dish.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `DishRows.test.tsx`: "offers a recipe for a dish ..."; `form`: "is filled in with the name of the dish ..."; `e2e` |
| B2 | `api`: "takes the dish, which keeps its place and its entries"; `e2e` |
| B3 | `api`: "leaves the typed calories until its own ones are known" |
| B4 | `api`: the same two; `form`: "shows the calories of the dish before and after the save"; `e2e` |
| B5 | `api`: "takes the dish, which keeps its place and its entries"; `e2e` |
| B6 | `api`: "takes the dish ..." stores another name |
| B7 | `api`: "is refused for a dish with a recipe and for an ingredient", "is refused when the dish is its own ingredient"; `DishRows.test.tsx`; `form`: "does not offer the dish as an ingredient ..." |
| B8 | `api`: "is refused ...", "is stored once when ..."; `create-save-recipe-action.test.ts`: "says why the dish cannot get a recipe ..."; `form`: "keeps the typed values after the refusal ..." |
| B9 | `api`: "leaves the dish with its last calories when it is deleted ..." |
| AC2 | `e2e`: "a dish of the list gets a recipe and stays one dish" |

## Decisions

- The dish is in the address (`/recipes/new?dishId=`), so the form survives a reload.
- The form keeps the dish it was opened with: a refresh of the page after another change must not replace a half-written recipe with a message.
- A row learns from `isIngredient` of the API that it cannot get a recipe; the page does not read the recipes for it.

## Implementation

- [x] 1. `dishId` of a new recipe and `isIngredient` of a dish in the API.
- [x] 2. The link in the list of dishes and the form for a dish.
- [x] 3. Stories, the e2e test and the living docs.
