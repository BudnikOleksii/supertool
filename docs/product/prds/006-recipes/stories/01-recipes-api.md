# The API stores recipes with ingredients and steps

## What

A signed-in person can keep their own recipes through the API. A recipe has a name, an ordered list of ingredients and an ordered list of steps of cooking. Calories are not part of this story, and it has no screen.

## Behaviour

1. `POST /api/v1/recipes` with a name, ingredients and steps stores the recipe and answers 201 with it. The ingredients and the steps come back in the order in which they were sent.
2. An ingredient has a name and, optionally, an amount with a unit: grams or portions. "Salt" without an amount is valid. An amount without a unit, or a unit without an amount, is not.
3. `GET /api/v1/recipes` answers with one page of the person's recipes, each with its id and name, and the total number. They are sorted by name in the same order as the dishes, and recipes with the same name have a fixed order among themselves. An optional search text keeps the recipes whose name contains it, by the same rules as the search of the dishes.
4. `GET /api/v1/recipes/:id` answers with one recipe with its ingredients and steps.
5. `PATCH /api/v1/recipes/:id` changes the name, the ingredients or the steps and answers with the changed recipe. A field that is left out keeps its value; `null` is refused. A list that is sent replaces the stored one as a whole.
6. `DELETE /api/v1/recipes/:id` removes the recipe and answers 204.
7. An unknown recipe, or one of another person, is answered with 404 in behaviours 4 to 6, and nothing changes. A request without a session is answered with 401.
8. A value that is not valid is answered with 400 and `VALIDATION_ERROR`, and nothing is stored: a name of a recipe or an ingredient that is empty after the spaces around it are removed or longer than 100 characters; an empty step or one longer than 1000 characters; more than 50 ingredients or 50 steps; grams that are not a whole number from 1 to 10000; portions that are not more than 0 and at most 100 with at most two decimals; a text with U+0000.
9. A recipe without ingredients and without steps is refused with 400, also when a change would leave it so.
10. Two recipes of one person may have the same name, and one recipe may name the same ingredient twice. Deleting an account deletes its recipes.

## Acceptance criteria

1. Each behaviour has a test, those about stored data against a real database.
2. A change of a recipe is stored as a whole or not at all: a test makes the second write fail and finds the old recipe complete.
3. The bounds are constants in `@supertool/config`, because the form uses them too.
4. The unit of an amount is a named type in the generated client, and the client is up to date.
5. `docs/architecture/target-architecture.md` §15 has a row for the new capability.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Pages: `02-write-and-read-a-recipe` and `03-change-and-find-recipes`.
- The yield, an ingredient from the list of dishes, calories and the diary: `04-recipe-calories-api`.

## Notes

- Capability: `docs/specs/recipes/spec.md`, a new one. The order and the search of the dishes are in `docs/specs/dishes/spec.md`.
- No risky path is touched. There is a migration.
- Follow `apps/api/src/modules/dishes/` for the layers, the paging, the sorting and the checks. The bounds of an amount are those of a diary entry; reuse its constants.
- `04-recipe-calories-api` will connect an ingredient with a dish, so give every ingredient an id of its own.
