# Tasks

Story: #512

## Proof of each behaviour

`recipes` is `apps/api/test/integration/recipes.integration.spec.ts`, against a real Postgres.

| Behaviour | Proof |
|---|---|
| B1 | `recipes`: "stores a recipe and keeps the order ..." |
| B2 | `recipes`: "stores a recipe and keeps the order ...", "refuses a wrong or missing value ..."; `find-ingredient-problem.spec.ts` |
| B3 | `recipes`: the tests of the list and the search |
| B4 | `recipes`: "stores a recipe ..." reads it by its id |
| B5 | `recipes`: "changes ... and keeps the other values", "replaces the whole list of ingredients", "refuses a change with a wrong value ..." |
| B6 | `recipes`: "deletes only the named recipe, with its ingredients" |
| B7 | `recipes`: "answers 404 for an unknown recipe and for one of another person", "answers 401 without a session" |
| B8 | `recipes`: "refuses a wrong or missing value ...", "refuses a change with a wrong value ...", "accepts the longest texts ..." |
| B9 | `recipes`: "refuses a recipe without ingredients and steps", "refuses a change that removes ...", "refuses one of two changes at once ..." |
| B10 | `recipes`: "gives recipes with the same name a fixed order ...", "replaces the whole list of ingredients"; `delete-account.integration.spec.ts` |
| AC2 | `recipes`: "keeps the old recipe complete when the new ingredients cannot be written" |

## Decisions

- An ingredient is a row of its own, because #515 connects it with a dish. The steps are only read and written together, so they are a list of texts in the row of the recipe.
- A change locks the recipe first. Without the lock two changes at once could each remove one list and leave an empty recipe.
- The field of an amount is `quantity`, as in a diary entry: `amount` is a name of money (`api-boundaries/money-string`).
- The bounds of an amount are the ones of a diary entry. Their check moved to `apps/api/src/shared/quantities/`, because two modules use it now.
- The checks of the DTOs (`dto-openapi-drift.spec.ts`, `dto-nul-character.spec.ts`) now understand a list of texts with bounds and a list of nested DTOs. The DTO of the nested list is checked by itself.
- The port `BackendApi` gets its methods with the first screen that calls them (#513).

## Implementation

- [x] 1. Limits and units in `@supertool/config`, the two tables and their migration.
- [x] 2. The module `recipes` and its tests.
- [x] 3. The generated client and the living docs.
