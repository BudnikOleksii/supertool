# The API stores the dishes of a person

## What

A signed-in person can keep a list of their own dishes through the API. A dish has a name, one measure (per portion or per 100 g) and the calories for that measure. The food diary will make its entries from these dishes. This story has no screen.

## Behaviour

1. `POST /api/v1/dishes` with a name, a measure and the calories stores the dish and answers 201 with it.
2. `GET /api/v1/dishes` answers with a page of the person's dishes and the total, sorted by name without a difference between capital and small letters. Dishes with the same name have a fixed order among themselves. An optional search text keeps the dishes whose name contains it, also without that difference.
3. `GET /api/v1/dishes/:id` answers with one dish.
4. `PATCH /api/v1/dishes/:id` changes the name, the measure or the calories, and answers with the changed dish. A field that is left out keeps its value; `null` is refused.
5. `DELETE /api/v1/dishes/:id` removes the dish and answers 204.
6. An unknown dish, or one of another person, is answered with 404 in behaviours 3 to 5, and nothing changes.
7. A value that is not valid is answered with 400 and `VALIDATION_ERROR`, and nothing is stored: a name that is empty after the spaces around it are removed, is longer than 100 characters or holds U+0000; an unknown measure; calories that are not a whole number from 0 to 10000.
8. Two dishes of one person may have the same name.
9. A request without a session is answered with 401.
10. Deleting an account deletes its dishes.

## Acceptance criteria

1. Each behaviour has a test, those about stored data against a real database.
2. The bounds of the calories and the list of measures are constants in `@supertool/config`, because the form uses them too.
3. The measure is a named type in the generated client, and the client is up to date.
4. `docs/architecture/target-architecture.md` §15 has a row for the new capability.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The page with the dishes: `04-dishes-screen`.
- Entries of the diary, and what a change or a deletion of a dish means for them: `05-diary-entries-api`.
- The order by how often a dish is recorded: `07-record-dishes`.

## Notes

- Capability: `docs/specs/dishes/spec.md`, a new one.
- Risky paths: a migration in `apps/api/src/database/migrations/` and `openapi.json`, so the pull request waits for the owner.
- Follow `apps/api/src/modules/recurring-transactions/` for the layers and the paging, and `trimValue` and `@IsNulFree()` for texts. Calories are not money: they are integers, in the database too.
- Nothing here depends on the new app, so this story can go in parallel with `01-empty-app-in-tools-list`.
