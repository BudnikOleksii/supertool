# A person writes a recipe down and cooks from it

Depends on: 01-recipes-api

## What

Health and Food gets the page "Recipes". A person writes a recipe down with its ingredients and its steps, each step in a field of its own, and opens it later to cook from it.

## Behaviour

1. "Recipes" in the sidebar opens a page with the person's recipes, sorted by name. A press on a recipe opens it. A list longer than one page can be paged.
2. Without recipes the page says so and offers to write the first one. When the list cannot be read, it shows an error, not an empty list.
3. "New recipe" opens a page with a field for the name, one empty ingredient and one empty step.
4. An ingredient has a name, an amount and a unit, grams or portions. The amount may stay empty. "Add ingredient" adds an empty one at the end and moves the focus into it.
5. A step is one text field of several lines, with its number next to it. "Add step" adds an empty one at the end and moves the focus into it.
6. Every ingredient and every step can be removed, and moved up or down by one place with a button. The numbers of the steps follow the order. After a move the focus stays on the moved item.
7. An ingredient or a step that is completely empty is left out when the recipe is saved. When nothing is left, the form says that a recipe needs at least one ingredient or one step.
8. After the save the recipe opens for reading, and a message says that it was saved.
9. The page of a recipe shows its name, the ingredients with their amounts, and the numbered steps. Line breaks inside a step are kept. An ingredient without an amount shows only its name. The steps are in a larger text than the body text of the other pages, and all ingredients and steps are visible without a press: nothing is collapsed or on a second tab.
10. A wrong value shows its message at its field and no request is sent: a missing name or one of more than 100 characters, an ingredient with an amount but no name or with a name of more than 100 characters, grams that are not a whole number from 1 to 10000, portions that are not more than 0 and at most 100 with at most two decimals, a step of more than 1000 characters. At 50 ingredients or 50 steps the button to add one more is disabled, and the page says why.
11. When the save fails, a message says so, everything typed stays, and the person can try again. While the request runs its button is disabled, so a double click stores one recipe.
12. The address of a recipe that does not exist, or that belongs to another person, shows the page "not found".

## Acceptance criteria

1. Each behaviour has a test.
2. An e2e test writes a recipe with three ingredients, one of them without an amount, and three steps, moves the last step to the top with the keyboard alone, saves it and reads it in the new order after a reload.
3. On a narrow screen neither page scrolls sideways, also with a name of 100 letters without a space and a step of 1000 characters. An e2e test checks it.
4. The steps are an ordered list for a screen reader, and every button to move or remove names its item.
5. Every text exists in English and in Ukrainian. The page is called "Рецепти".
6. New components have their stories in Storybook, and the pages were looked at in both themes, on a wide and on a narrow screen.
7. `docs/architecture/target-architecture.md` §4 and §15 name the new slices and screens.
8. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Changing, deleting and searching: `03-change-and-find-recipes`.
- The yield, calories and the diary: `06-recipe-calories-on-the-pages`.
- Photos, timers, ticking off steps and dragging items with the mouse: not planned now.

## Notes

- Capability: `docs/specs/recipes/spec.md`.
- No risky path is touched.
- The form is a page and not a dialog like the one of a dish, because a recipe is long. `03-change-and-find-recipes` uses the same form.
- Patterns: `packages/features/src/dishes-manage/` for the list, the form and its errors. A list of fields that grows is new here: look at `useFieldArray` of react-hook-form before you write one.
