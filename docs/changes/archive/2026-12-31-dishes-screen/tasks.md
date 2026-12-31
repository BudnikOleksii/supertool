# Tasks

Story: #464

## Proof of each behaviour

The unit tests are in `packages/features/src/dishes-manage/`; `e2e` is `apps/e2e/src/specs/dishes.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `ui/DishRows.test.tsx`, `ui/DishList.test.tsx`; `e2e` opens the page from the sidebar |
| B2 | `ui/DishList.test.tsx`: "offers the first dish when there is none" |
| B3 | `ui/DishFormProvider.test.tsx`: "a new dish"; `api/dish-actions.test.ts`: the page that holds the dish; `e2e` |
| B4 | `ui/DishFormProvider.test.tsx`: "a change of a dish"; `e2e` |
| B5 | `ui/DishRows.test.tsx`: "names the dish ...", "deletes nothing on a cancel"; `e2e` |
| B6 | `packages/entities/src/dish/model/dish-form-schema.test.ts`, `ui/DishForm.test.tsx` |
| B7 | `ui/DishFormProvider.test.tsx`: "a save that fails", "a save that still runs"; `ui/DishRows.test.tsx`; `e2e` with a lost connection |
| B8 | `ui/DishSearch.test.tsx`, `ui/DishList.test.tsx`: "says that the search finds nothing"; `e2e` with a reload |
| B9 | `ui/DishList.test.tsx`: the paging and the last page; `api/dish-actions.test.ts`: "delete a dish" |
| B10 | `ui/DishList.test.tsx`: "shows an error, and no empty list ..." |

## Decisions

- One slice, `dishes-manage`, like `categories-manage`: the list, the form and the delete are one scenario, "keep the list in order".
- The form opens in a dialog and not on a page of its own, so the search, the page of the list and the message about the save stay.
- The schema of the form and the request body are in `entities/dish`, because the diary (`07-record-dishes`) needs them too, and two features never import each other.
- `useSearchField` moved from `transactions-list` to `@supertool/lib`: both lists use it.
- `Dialog` of `@supertool/ui` can be opened by its host, without a trigger, and can name the element that gets the first focus.

## Implementation

- [x] 1. The port `dishes`, its adapter and the fake.
- [x] 2. The schema, the search params and the actions.
- [x] 3. The components, the screen, the page and the entry of the sidebar.
- [x] 4. The stories, the e2e spec and the visual QA.
- [x] 5. The living docs.
