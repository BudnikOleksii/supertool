# A person keeps their list of dishes on a page

Depends on: 01-empty-app-in-tools-list, 03-dishes-api

## What

Health and Food gets the page "Dishes". A person adds a dish once, with its calories per portion or per 100 g, and finds, changes or deletes it later. The page is for keeping the list in order; the diary will offer the same dishes for recording.

## Behaviour

1. "Dishes" in the sidebar opens a page with the person's dishes, sorted by name. Each row shows the name and the calories with the measure, for example "250 kcal per portion" or "120 kcal per 100 g".
2. Without dishes the page says so and offers to add the first one.
3. "Add dish" opens a form with the name, the measure and the calories. The measure is "per portion" until the person changes it. After the save the dish is in the list and the page says that it was saved.
4. "Edit" of a row opens the same form with the stored values. After the save the row shows the new ones.
5. "Delete" of a row asks for a confirmation that names the dish. After it the dish is gone from the list. Without the confirmation nothing changes.
6. When a value is not valid, the field says why and no request is sent: a missing name or one of more than 100 characters, missing calories, or calories that are not a whole number from 0 to 10000.
7. When a save or a deletion fails, a message says so, the typed values stay, and the person can try again. While a request runs its button is disabled, so a double click sends one request.
8. A search field above the list keeps the dishes whose name contains the text. The search is in the address, so it stays after a reload. When nothing matches, the page says so.
9. A list longer than one page can be paged. After the deletion of the last dish of the last page, the page before it is shown.
10. When the list cannot be read, the page shows an error, not an empty list.

## Acceptance criteria

1. Each behaviour has a test.
2. An e2e test adds a dish, changes its calories, finds it with the search and deletes it.
3. The form can be filled in and saved with the keyboard alone. After a failed check the focus is on the first wrong field, and its message is its accessible description.
4. Every text exists in English and in Ukrainian.
5. New components have their stories in Storybook, and the page was looked at in both themes, on a wide and on a narrow screen.
6. `docs/architecture/target-architecture.md` §4 and §15 name the new slices and the screen.
7. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Recording a dish as eaten, and adding a dish from the diary: `07-record-dishes`.
- Entries of the diary: `05-diary-entries-api`.

## Notes

- Capability: `docs/specs/dishes/spec.md`.
- No risky path is touched.
- The form will be used a second time, in the diary (`07-record-dishes`). Two features never import each other: keep its schema where both can reach it, or let the surface put the form in.
- The patterns to follow: `packages/features/src/categories-manage/` for the form and the dialog, `packages/features/src/recurring-transactions-list/` for the list with its paging, and the form of a transaction for errors that belong to a field.
