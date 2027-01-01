# Tasks

Story: #513

## Proof of each behaviour

`e2e` is `apps/e2e/src/specs/recipes.spec.ts`; the other files are in `packages/features/src/` and `packages/surfaces/src/recipes/ui/`.

| Behaviour | Proof |
|---|---|
| B1 | `RecipeList.test.tsx`: "leads from the names ...", "opens the last page ..."; `e2e`: "are written with the keyboard ..." |
| B2 | `RecipeList.test.tsx`: "offers to write the first recipe ...", "shows an error, and no empty list ..." |
| B3 | `RecipeForm.test.tsx`: "starts with one empty ingredient in grams and one empty step" |
| B4, B5 | `RecipeForm.test.tsx`: "adds an ingredient and a step at the end ..."; `e2e`: "are written with the keyboard ..." |
| B6 | `RecipeForm.test.tsx`: "moves a step ...", "removes an item ..."; `e2e`: "are written with the keyboard ..." |
| B7 | `recipe-form.test.ts`: "become a request without the empty items ...", "need one ingredient or one step"; `RecipeForm.test.tsx`: "asks for one ingredient or one step ..." |
| B8 | `create-create-recipe-action.test.ts`; `RecipeSavedNotice.test.tsx`; `e2e`: "are written with the keyboard ..." |
| B9 | `RecipeView.test.tsx`; `e2e`: "are written with the keyboard ..." |
| B10 | `recipe-form.test.ts`; `RecipeForm.test.tsx`: "shows each wrong value at its field ...", "disables ... at the limit ..." |
| B11 | `RecipeForm.test.tsx`: "keeps the typed text after a failed save ...", "stores one recipe on a double click"; `e2e`: "keep the typed text ..." |
| B12 | `load-recipe-page.test.ts`; `RecipeScreen.test.tsx`; `e2e`: "answer the unknown address ..." |

## Decisions

- The message about a save travels as `saved` in the address, because the recipe opens with a redirect. The notice removes it, so a reload or a shared link does not repeat it.
- The checks of an amount moved from `diary-manage` to the entity `quantity`, because two slices use them now.
- An address that is no id gets "not found" as well: the person cannot tell the two cases apart.
- After a removal the focus goes to the button that adds an item: the removed item had it, and this button is always there.

## Implementation

- [x] 1. The port, the addresses, the texts and the field of several lines (`Textarea`).
- [x] 2. The slices `recipes-list`, `recipe-view` and `recipe-form`, the surface and the pages.
- [x] 3. The stories, the e2e spec and the living docs.
