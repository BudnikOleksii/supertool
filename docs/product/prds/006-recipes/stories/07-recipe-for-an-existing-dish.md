# A person adds a recipe to a dish they already have

Depends on: 06-recipe-calories-on-the-pages

## What

A person who has recorded "Borscht" for weeks can write its recipe down without getting a second "Borscht". The dish stays the one it was in the list and in the diary.

## Behaviour

1. A dish without a recipe has the action "Add recipe" on the page "Dishes". It opens the form of a new recipe with the name of the dish filled in and says which dish the recipe is for.
2. After the save the recipe belongs to that dish, and no second dish appears. When the person leaves without a save, nothing changes.
3. While the calories of the recipe cannot be worked out, the dish keeps its typed calories and measure, and they can still be changed by hand.
4. When the calories can be worked out, they and their measure replace the typed ones. Before the save the form shows both, for example "now 250 kcal per portion, after the save 310 kcal per portion".
5. The dish keeps its place among the ones recorded most in the diary, and its past entries stay as they are.
6. A name that is changed in the form changes the name of the dish too.
7. A dish that is an ingredient of a recipe cannot get one. "Add recipe" is not offered for it, and the row says why. The API refuses it with 409. The other way round, the form does not offer the dish as an ingredient of its own recipe, and the API refuses such a recipe with 400.
8. The API refuses a second recipe for the same dish with 409, also when two requests come at the same moment, and answers 404 for a dish that is unknown or belongs to another person. The form then says that the dish has a recipe already, became an ingredient of another recipe (behaviour 7), or no longer exists, and keeps everything typed.
9. Deleting the recipe leaves the dish with its last calories and measure, and "Add recipe" is offered again.

## Acceptance criteria

1. Each behaviour has a test, those about stored data against a real database.
2. An e2e test records a dish in the diary, adds a recipe with calories to it, and sees one dish with the new calories in the list while the entry keeps the old ones.
3. Every text exists in English and in Ukrainian.
4. New or changed components have their stories in Storybook, and the pages were looked at in both themes, on a wide and on a narrow screen.
5. The generated client is up to date, and `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Joining a recipe with a dish after both exist: not planned. The person deletes one of them.
- Turning a dish with a recipe into an ingredient: a recipe is not an ingredient of another one.

## Notes

- Capabilities: `docs/specs/recipes/spec.md` and `docs/specs/dishes/spec.md`.
- No risky path is touched.
- The rules for the name, the calories and the deletion of a dish with a recipe exist since `04-recipe-calories-api`: one name for both, calories by hand only while the recipe does not know them, no deletion of the dish while the recipe exists.
