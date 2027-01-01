# The page "Dishes" shows which dishes come from a recipe

Depends on: 02-write-and-read-a-recipe, 04-recipe-calories-api

## What

A recipe with known calories has a dish in the person's list. On the page "Dishes" the person sees where such a dish comes from, and the page offers only what is possible with it. Today the page would offer a change and a deletion that the API refuses.

## Behaviour

1. A dish that belongs to a recipe is marked in the list as made from a recipe, with a link that opens the recipe.
2. While its calories come from the recipe, "Edit" opens the form with the name only. The form shows the calories and the measure as text and says that they come from the recipe.
3. After a changed name is saved, the dish and the recipe both have the new name.
4. While the calories of the recipe cannot be worked out, the form of its dish has all fields, as for any dish.
5. "Delete" is not offered for a dish that belongs to a recipe. The row says that the recipe has to be deleted first.
6. When a dish got a recipe in another tab, a change or a deletion that the API refuses shows a message that says why, and the typed values stay.
7. Dishes without a recipe look and work as before.

## Acceptance criteria

1. Each behaviour has a test.
2. An e2e test creates a recipe with calories through the API, opens its recipe from the page "Dishes", renames the dish and sees the new name on the page of the recipe.
3. Every text exists in English and in Ukrainian.
4. New or changed components have their stories in Storybook, and the page was looked at in both themes, on a wide and on a narrow screen.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Giving a recipe its yield and its calories on a page: `06-recipe-calories-on-the-pages`. Until then only the API can create such a dish.
- "Add recipe" on a dish: `07-recipe-for-an-existing-dish`.

## Notes

- Capability: `docs/specs/dishes/spec.md`.
- No risky path is touched.
- The API says for each dish which recipe it belongs to and whether its calories come from it. It answers 409 to a refused change or deletion.
- The page is `packages/surfaces/src/dishes/` with `packages/features/src/dishes-manage/`.
