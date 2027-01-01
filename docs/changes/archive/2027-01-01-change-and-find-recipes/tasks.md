# Tasks

Story: #514

## Proof of each behaviour

`e2e` is "are found, changed and deleted" in `apps/e2e/src/specs/recipes.spec.ts`; the other files are in `packages/features/src/`.

| Behaviour | Proof |
|---|---|
| B1 | `build-recipe-form-values.test.ts`; `RecipeForm.test.tsx`: "opens with its values ..."; `e2e` |
| B2 | `create-save-recipe-action.test.ts`: "changes a stored recipe ..."; `RecipeForm.test.tsx`: "leads back to the recipe ..."; `e2e` |
| B3 | The form and its tests are the ones of a new recipe: `RecipeForm.test.tsx`, `recipe-form.test.ts` |
| B4 | `DeleteRecipeButton.test.tsx`; `create-delete-recipe-action.test.ts`; `RecipeDeletedNotice.test.tsx`; `e2e` |
| B5 | `DeleteRecipeButton.test.tsx`: "stays open with a message after a failure ..." |
| B6 | `RecipeForm.test.tsx`: "says that the recipe is gone ..."; `create-delete-recipe-action.test.ts`: "opens the list when another tab ..." |
| B7 | `RecipeSearch.test.tsx`; `RecipeList.test.tsx`; `e2e` |
| B8 | `RecipeList.test.tsx`: "says that the search finds nothing ..."; `e2e` |
| B9 | `RecipeList.test.tsx`: "opens the last page ..." |

## Decisions

- One action stores a new and a changed recipe: both send the whole form, and only the call of the API differs.
- The search and the page of a list in its address moved from `dishes-manage` to `entities/transaction/model/list-place`, next to the names of the parameters. Both lists use it.
- The dialog of a deletion is its own in every slice, as before: the parts they share are the primitives of `@supertool/ui`.

## Implementation

- [x] 1. The port, the addresses, the texts and the shared place of a list.
- [x] 2. The change, the slice `recipe-delete`, the search, and the pages.
- [x] 3. The stories, the e2e spec and the living docs.
