# A person changes, deletes and finds recipes

Depends on: 02-write-and-read-a-recipe

## What

A recipe gets better every time it is cooked, and the list gets longer. A person corrects a recipe, removes one they do not need, and finds one by its name.

## Behaviour

1. "Edit" on the page of a recipe opens the form with the stored name, ingredients and steps in their order.
2. After the save the recipe opens for reading with the new values, and a message says that it was saved. "Cancel" leads back to the recipe and changes nothing.
3. The checks, the message of a failed save and the protection against a double click are those of a new recipe: a missing or too long name, a wrong amount, a step of more than 1000 characters, or no ingredient and no step is shown in the form, and no request is sent. What was typed stays after a failed save.
4. "Delete" on the page of a recipe asks for a confirmation that names it. After it the list opens without the recipe, and a message says that it was deleted. Without the confirmation nothing changes.
5. When a deletion fails, the dialog stays open with a message, and the person can try again.
6. When the recipe was deleted in another tab, a save says that it no longer exists and keeps what was typed, and a deletion leads to the list.
7. A search field above the list keeps the recipes whose name contains the text, without a difference between capital and small letters. The search is in the address, so it stays after a reload, and a new search starts at the first page.
8. When nothing matches, the page says so and does not offer to write the first recipe.
9. An address with a page after the last one opens the last page.

## Acceptance criteria

1. Each behaviour has a test.
2. An e2e test finds a recipe with the search, changes a step, adds an ingredient, sees both after a reload, and deletes the recipe.
3. Every text exists in English and in Ukrainian.
4. New components have their stories in Storybook, and the pages were looked at in both themes, on a wide and on a narrow screen.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- A search by ingredient, tags and favourites: not planned now.
- Calories: `06-recipe-calories-on-the-pages`.
- Two tabs that change the same recipe: the last save wins, as for dishes.

## Notes

- Capability: `docs/specs/recipes/spec.md`.
- No risky path is touched.
- The search, its place in the address, the paging and the delete dialog exist for dishes: `packages/features/src/dishes-manage/`. Two features never import each other; move what both need to a lower layer.
