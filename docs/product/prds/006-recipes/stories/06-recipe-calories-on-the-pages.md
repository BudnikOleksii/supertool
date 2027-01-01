# A person sees the calories of a recipe and records it in the diary

Depends on: 03-change-and-find-recipes, 05-dish-of-a-recipe

## What

In the form of a recipe a person takes ingredients from their list of dishes and products, or adds a new product on the spot, and says how much comes out. The recipe then shows its calories and can be recorded in the diary like any dish. Nobody has to do it: a recipe without calories stays complete.

## Behaviour

1. While the person types the name of an ingredient, the form offers matching items of their list, each with its calories and measure. Choosing one links the ingredient and sets the unit of the amount. Typing on without a choice keeps the plain name. Dishes that belong to a recipe are not offered.
2. "New product" in an ingredient asks for a name, "per portion" or "per 100 g", and the calories. After its save the product is in the list on the page "Dishes" and is chosen in the ingredient. The rest of the form stays as typed.
3. A linked ingredient shows the calories and the measure of its item, and its name cannot be typed over. "Remove the link" turns it into a plain ingredient: the name and the amount stay, the calories go. An ingredient that kept its calories after its item was deleted, or after the measure of the item was changed, looks the same, with a note that it no longer follows the list, and its calories can be removed in the same way.
4. The form has an optional yield: a number of portions, or the weight of the cooked food in grams. A wrong value shows its message and sends no request: portions have to be more than 0 and at most 100 with at most two decimals, grams a whole number from 1 to 100000.
5. While the form is filled in, it shows the total and the calories per portion or per 100 g as soon as they can be worked out. They are the same as on the page of the recipe after the save. The calories of an ingredient and the total are shown as whole numbers, each rounded half up from its own exact value, and the calories of the recipe come from the exact sum: 0.5 portions of 125 kcal and 150 g of 85 kcal per 100 g show 63 and 128, and a total of 190.
6. While they cannot be worked out, the form and the page of the recipe say what is missing: the yield, an ingredient with calories, or the calories of the ingredients that have an amount, by name. A result above 10000 kcal asks to check the yield. It is a hint, not an error, and the recipe can be saved.
7. The page of a recipe shows the yield, the calories of each counted ingredient, the total, and the calories per portion or per 100 g. The list of recipes shows the calories per portion or per 100 g, or nothing when they are not known.
8. A recipe with known calories is offered in the diary among the dishes, and is recorded by portions or grams. It follows the same order: the ones recorded most at the top.
9. The confirmation of deleting a recipe that has a dish says that the dish stays in the list.
10. An ingredient whose item was deleted in the meantime makes the save fail with a message at that ingredient, and everything typed stays. An ingredient that was saved before its item was deleted keeps its calories and can be saved again.

## Acceptance criteria

1. Each behaviour has a test.
2. An e2e test writes a recipe with one item of the list, one new product and "salt" without an amount, gives it 4 portions, sees the calories, records 2 portions in the diary and sees the right total of the day.
3. An e2e test then corrects the calories of an ingredient on the page "Dishes": the recipe shows the new calories, and the entry in the diary keeps the old ones.
4. A person with more dishes than one page of the API holds can find each of them in an ingredient.
5. The whole form can be filled in with the keyboard alone.
6. Every text exists in English and in Ukrainian.
7. New or changed components have their stories in Storybook, and the pages were looked at in both themes, on a wide and on a narrow screen.
8. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The page "Dishes": its dishes of recipes are in `05-dish-of-a-recipe`.
- A recipe for a dish that exists: `07-recipe-for-an-existing-dish`.
- Writing a recipe from the diary, and recording from the page of a recipe: not planned now.
- Changing the number of portions to cook and scaling the amounts: not planned now.

## Notes

- Capabilities: `docs/specs/recipes/spec.md` and `docs/specs/dishes/spec.md`.
- No risky path is touched.
- The diary needs no new code for behaviour 8 when the dish of a recipe is an ordinary dish of the API; prove it with a test.
- The form of a new dish and its checks are in `packages/entities/src/dish/`, and the diary already adds a dish on the spot: `packages/features/src/diary-manage/`.
- Use the calculation in `packages/shared/core/src/primitives/` for behaviour 5, not a copy.
