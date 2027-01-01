# The API works out the calories of a recipe and makes its dish

Depends on: 01-recipes-api

## What

An ingredient can come from the person's list of dishes, which holds products too, and a recipe can say how much comes out. From both the API works out the calories and keeps a dish for the recipe, so the diary can record it like any other. This story has no screen.

"Calories of a recipe" below means the calories of one portion, or of 100 g of the cooked food, depending on the yield.

## Behaviour

1. An ingredient of a recipe may name a dish of the person. It then shows the name of that dish, and its amount is in the unit of the dish's measure: portions for "per portion", grams for "per 100 g". Another unit is refused with 400.
2. A recipe may have a yield: a number of portions (more than 0 and at most 100, at most two decimals) or the cooked weight in grams (a whole number from 1 to 100000), never both. `null` removes it.
3. The calories of a recipe are known when it has a yield, at least one counted ingredient, and no ingredient with an amount but without calories. An ingredient is counted when it has an amount and calories: from its dish, or kept from one (behaviour 8). An ingredient without an amount does not count and does not stand in the way.
4. The calories are the exact sum of the ingredients, divided by the portions or by the weight in hundreds of grams, and rounded once, half up. 1000 kcal in 3 portions are 333. The sum is exact: the rounded values of behaviour 5 are never added up.
5. The answer with one recipe holds the calories of each counted ingredient, the total and the calories of the recipe, all whole numbers, each rounded half up from its own exact value. Example: 0.5 portions of 125 kcal and 150 g of 85 kcal per 100 g are 63 and 128, and the total is 190. When these are not known, it says why: no yield, no counted ingredient, the ingredients with an amount but without calories, or a result above 10000. The list of recipes holds the calories and their measure too, or `null`.
6. When the calories of a recipe become known for the first time, the list of dishes gets a dish with its name, measure and calories. Later changes of the recipe change the same dish. The dish can be recorded in the diary like any other.
7. When the calories of a dish are changed, all recipes that use it as an ingredient are worked out again, and so are their dishes. Entries of the diary stay as they are.
8. When a dish that is an ingredient is deleted, or its measure is changed, the recipes that use it keep its last name, measure and calories and no longer follow it. They keep them when the recipe is saved again and when the amount of that ingredient is changed.
9. The dish of a recipe has the same name as the recipe; a change of one changes the other. While the calories of the recipe are known, a change of the measure or the calories of its dish is refused with 409. When they are not known any more, the dish keeps its last ones, and they can be changed like those of any dish until the calories of the recipe are known again.
10. The dish of a recipe cannot be an ingredient: such a recipe is refused with 400. A dish that is unknown or belongs to another person is answered with 404, and the answer names the ingredients it is about by their place in the list. Nothing is stored in both cases.
11. Deleting a recipe leaves its dish in the list as an ordinary one. Deleting the dish of a recipe is refused with 409, and nothing changes. Deleting the account deletes its recipes and its dishes, also those that belong together.
12. A dish in the answers of the API says which recipe it belongs to, if any, and whether its calories come from that recipe.

## Acceptance criteria

1. Each behaviour has a test, those about stored data against a real database.
2. A test for the sum has a fractional amount (0.5 portions), a weight that is not a multiple of 100 and a result of exactly half a calorie.
3. A change of a dish and the new calories of its recipes are stored together or not at all.
4. Two requests at the same moment, one that changes the calories of a dish and one that saves a recipe with it, leave a recipe with the new calories. A test runs both orders.
5. Recipes stored before this story can be read and changed; their calories are not known.
6. The calculation is in `packages/shared/core/src/primitives/`, because the form shows the calories before the save.
7. The generated client is up to date, and `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The pages: `05-dish-of-a-recipe` and `06-recipe-calories-on-the-pages`. Until then no person can give a recipe a yield, so the page "Dishes" shows no dish of a recipe.
- A recipe for a dish that exists: `07-recipe-for-an-existing-dish`.

## Notes

- Capabilities: `docs/specs/recipes/spec.md`, and `docs/specs/dishes/spec.md` for the changed rules of a dish.
- No risky path is touched. There is a migration.
- The diary already keeps a copy of the name, the measure and the calories in an entry and only loses the link when a dish is deleted: `apps/api/src/database/schemas/diary-entries.ts`. An ingredient can work in the same way.
- Behaviour 8 is the trap: a list of ingredients that is sent replaces the stored one, so the API has to recognise an ingredient that stays. Each one has an id.
- Calculate with integers, as `packages/shared/core/src/primitives/calories/calculate-entry-calories.ts` does.
