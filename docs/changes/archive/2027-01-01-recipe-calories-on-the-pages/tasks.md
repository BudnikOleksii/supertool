# Tasks

Story: #517

## Proof of each behaviour

`form` is `packages/features/src/recipe-form/ui/RecipeFormCalories.test.tsx`, `action` is `create-save-recipe-action.test.ts` of the same slice, `e2e` is `apps/e2e/src/specs/recipe-calories.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `form`: "an ingredient from the list of dishes"; `e2e` |
| B2 | `form`: "a new product in an ingredient"; `create-add-product-action.test.ts`; `e2e` |
| B3 | `form`: "becomes a plain one without its link ...", "a stored ingredient that kept its calories" |
| B4 | `recipe-form.test.ts`: "refuse the yield ...", "take the yield ..."; `form`: "shows a wrong yield ..." |
| B5 | `form`: "shows the total of the exact values ..." |
| B6 | `form`: "names the ingredients whose calories are missing", "asks for an ingredient with calories ..."; `RecipeView.test.tsx`: "says what is missing ..." |
| B7 | `RecipeView.test.tsx`: "shows the yield and the calories ..."; `RecipeList.test.tsx`: "shows the calories that are known" |
| B8 | `most-recorded-dishes.integration.spec.ts`: "offers the dish of a recipe in the same order"; `e2e` |
| B9 | `DeleteRecipeButton.test.tsx`: "says that the dish of the recipe stays" |
| B10 | `action`: "names the ingredient of the form ..."; `form`: "a save that the API refuses because of an ingredient" |
| AC2, AC3, AC5 | `e2e`: "a recipe written with the keyboard ..." |
| AC4 | `fetch-dish-choice.test.ts`: the reader takes every page |

## Decisions

- The ingredient is an `Autocomplete`, not the `Combobox`: a typed name is a value of its own, also when it matches nothing.
- A removed link also drops the `id` of the ingredient. With the `id` and the same name the API keeps the calories.
- The unit of a linked ingredient cannot be changed, because the API takes only the one of its measure.
- The reader of all dishes and the storing of a dish moved from `diary-manage` to the entity `dish`: two slices use them now.

## Implementation

- [x] 1. The suggestions, the link and the new product.
- [x] 2. The yield, the live calories and the hints.
- [x] 3. The page, the list and the confirmation.
- [x] 4. Stories, the e2e tests and the living docs.
