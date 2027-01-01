# Tasks

Story: #515

## Proof of each behaviour

`calories` is `apps/api/test/integration/recipe-calories.integration.spec.ts` and `recipes` is `recipes.integration.spec.ts` beside it, both against a real Postgres. `calculate` is `packages/shared/core/src/primitives/calories/calculate-recipe-calories.test.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `calories`: "takes the name of a dish ...", "refuses a unit that does not fit the dish" |
| B2 | `recipes`: "refuses a wrong or missing value ...", "refuses a change with a wrong value ..."; `calories`: "says noYield ..." |
| B3 | `calculate`: "knows no total of ..."; `calories`: "says ... when the calories are not known" |
| B4 | `calculate`: the table of the rounding |
| B5 | `calculate`: "rounds every ingredient and the total ..."; `calories`: "takes the name of a dish and rounds ...", "says ..." |
| B6 | `calories`: "appears when a stored recipe gets its yield", "appears with the first known calories and follows the recipe", "changes no entry of the diary" records the dish |
| B7 | `calories`: "changes every recipe with it and their dishes", "changes no entry of the diary" |
| B8 | `calories`: "leaves its last values in the recipe when it is ...", "refuses another unit for the kept values ..." |
| B9 | `calories`: "shares its name with the recipe ...", "keeps its last calories, and lets them change ..."; `dishes.service.spec.ts` |
| B10 | `calories`: "refuses the dish of a recipe ...", "answers 404 for an unknown dish ..." |
| B11 | `calories`: "stays in the list as an ordinary dish ...", "shares its name ... refuses ... a deletion"; `delete-account.integration.spec.ts` |
| B12 | `calories`: "appears with the first known calories ..."; `dishes.integration.spec.ts` |
| AC2 | `calculate`: "rounds every ingredient ..." and the table |
| AC3 | `calories`: "is stored with the new calories of its recipes or not at all" |
| AC4 | `calories`: "leaves the recipe with the new calories", in both orders |
| AC5 | `recipes`: all tests store and change recipes without a dish and a yield, as before |

## Decisions

- An ingredient copies the values of its dish, as a diary entry does. Only `dish_id` says whether it follows the dish.
- The calories of a recipe are stored, because the list shows them and the dish needs them. The answer with one recipe calculates the details again from the stored ingredients.
- Every write of a recipe or a dish locks the row of the person first. Locks of single recipes and dishes would be taken in different orders by a change of a dish and a save of a recipe, and could wait for each other.
- The code that writes across both tables is in `apps/api/src/shared/recipe-calories/`, because a module may not import the repository of another one.
- All reasons for unknown calories are named at once, so a person can mend them in one go.
- A `name` that is sent together with `dishId` is ignored: the dish gives the name.

## Implementation

- [x] 1. The calculation in `@supertool/core` and the limits in `@supertool/config`.
- [x] 2. The columns and their migration.
- [x] 3. Ingredients from dishes, the yield, the calories and the dish of a recipe, and their tests.
- [x] 4. The generated client, the test data of the frontend and the living docs.
