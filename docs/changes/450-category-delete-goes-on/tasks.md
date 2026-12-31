# Tasks

Story: #450

Read `design.md` first. Write each test before its code, run it, and keep the failure for the pull request body (A1). No migration, no change of a DTO or a decorator, and `apps/api/openapi.json` stays as it is (A3).

Files that change:

- `packages/shared/config/src/api-limits/category.ts` (new), `packages/shared/config/AGENTS.md`
- `apps/api/src/database/check-is-category-name-taken.ts` and its spec (new), `apps/api/src/shared/errors/category-name-taken-error.ts` (new)
- `apps/api/src/modules/transaction-categories/`: the repository, the service and `transaction-categories.service.spec.ts`
- `apps/api/test/integration/transaction-categories.integration.spec.ts`, `apps/api/test/integration/delete-category-race.integration.spec.ts`
- `packages/features/src/categories-manage/`: `api/create-delete-category-action.ts`, `api/category-actions.test.ts`, `model/delete-category-state.ts` (new), `ui/category-tree/use-delete-category.ts`, `ui/category-tree/DeleteCategoryDialog.test.tsx`, `ui/test-support/TestMessages.tsx`
- `packages/app-shell/src/server-actions/categories-manage.ts` (the return type of `deleteCategory`)
- `apps/money-tracker/messages/{en,uk}/categories-manage.json`, `apps/money-tracker/src/i18n/category-delete-messages.test.ts` (new)
- `apps/e2e/src/specs/categories.spec.ts`
- `apps/api/AGENTS.md`, `packages/features/AGENTS.md`, `docs/specs/categories/spec.md`, this folder

## Proof of each behaviour

| Behaviour | Proof | Steps |
|---|---|---|
| B1, the dialog asks for the subcategories and the user finishes without a reload | `apps/e2e/src/specs/categories.spec.ts` (the real refresh of the page), `DeleteCategoryDialog.test.tsx`, `category-actions.test.ts` | 1.1 to 1.4 |
| B2, the API: no server error, and nothing is changed | `transaction-categories.integration.spec.ts`; two requests at once in `delete-category-race.integration.spec.ts` | 2.1 to 2.5 |
| B2, the dialog names the collision and lets the user choose another place | `DeleteCategoryDialog.test.tsx`, `category-actions.test.ts` | 3.1 to 3.4 |
| B3, the other paths work as before | the existing cases of `DeleteCategoryDialog.test.tsx`, `category-actions.test.ts`, `transaction-categories.service.spec.ts`, `transaction-categories.integration.spec.ts` and `delete-category-race.integration.spec.ts`, without a change of an expectation | 4.1 |

A4 is `category-delete-messages.test.ts` (3.4) and the CI job `i18n-parity`.

## 1. A subcategory that was added after the page had loaded

- [ ] 1.1 `categories.spec.ts` (e2e): the user has "Food" and opens `/categories`. A second page of the same browser context creates the subcategory "Groceries" of "Food". On the first page, without a reload, the user deletes "Food" and confirms: the dialog shows "Move subcategories to". The user chooses "Top level (no parent)" and confirms: the list is exactly "Groceries". Run it before the code and keep the failure.
- [ ] 1.2 `category-actions.test.ts`: a delete that the API refuses with `UNPROCESSABLE_ENTITY` returns the error and calls `revalidatePath('/categories')` once. Then change the action. The existing case "returns the API error and does not revalidate" (`CONFLICT`) stays.
- [ ] 1.3 `DeleteCategoryDialog.test.tsx`: "Coffee" has no subcategory; the delete is refused with `UNPROCESSABLE_ENTITY`, and the dialog is rendered with a list that now has one. The field "Move subcategories to" appears; a confirm without a choice shows "Choose where to move the subcategories." and sends nothing; with "Top level" the request has `reassignChildrenToParentId: null`, and the dialog closes on success. A second case: the subcategory arrives after a transaction target was chosen and refused, and the chosen target is kept and sent too.
- [ ] 1.4 `DeleteCategoryDialog.test.tsx`: after such an arrival, a list without the category and its subcategory does not remove the field from the closing popup. Then let `useDialogState` follow the list as `design.md` says. The specs 1.1 to 1.4 are green.

## 2. A name that is taken, in the API

- [ ] 2.1 `transaction-categories.integration.spec.ts`: "Food" has the subcategory "Groceries" and a transaction, "Pets" has a subcategory "Groceries" too. The delete of "Food" with "Pets" as both targets answers 422 with `code: UNPROCESSABLE_ENTITY` and `details.reason: SUBCATEGORY_NAME_TAKEN`; all categories, their parents and the category of the transaction are as before. More cases: `null` as the target with a main category "Groceries"; `null` with a subcategory that has the name of the deleted category itself; and after the refusal the same delete with a free place answers 204. Run them before the code: they fail with 500.
- [ ] 2.2 `delete-category-race.integration.spec.ts`: "Food" has the subcategory "Lunch", another request holds a new "Lunch" under "Pets" (`holdCategory`), and the delete moves the subcategories to "Pets". After the commit of the held row the answer is the same 422 with the reason, and nothing is moved or deleted.
- [ ] 2.3 `check-is-category-name-taken.spec.ts`: true only for a `DrizzleQueryError` whose cause is a Postgres error `23505` of the unique constraint of `transaction_categories`; false for another constraint, another code, an error without a cause. Then write the check, next to `check-is-category-link-refused.ts` and in its form.
- [ ] 2.4 `CATEGORY_DELETE_REFUSAL_REASON` in `packages/shared/config/src/api-limits/category.ts`, with its union type.
- [ ] 2.5 `transaction-categories.service.spec.ts`: when `reassignChildren` rejects with `CategoryNameTakenError`, the delete rejects with a 422 that has the reason, and does not call `deleteScoped`; another error goes on unchanged. Then let the repository throw that error and the service translate it. 2.1 and 2.2 are green.

## 3. A name that is taken, in the dialog

- [ ] 3.1 `category-actions.test.ts`: an `UNPROCESSABLE_ENTITY` with `details.reason: SUBCATEGORY_NAME_TAKEN` gives the state with the code `SUBCATEGORY_NAME_TAKEN` and revalidates; an unknown reason gives `UNPROCESSABLE_ENTITY`. Then use `parseRefusalReason` in the action, with the state type of `model/delete-category-state.ts`.
- [ ] 3.2 `DeleteCategoryDialog.test.tsx`: both targets are chosen and the answer is `SUBCATEGORY_NAME_TAKEN`. The dialog stays open, shows only the message of the collision and keeps both targets. The user chooses another place and confirms: the request has the new place, and the dialog closes on success.
- [ ] 3.3 Adapt the types in `use-delete-category.ts` and in the server action of `app-shell`.
- [ ] 3.4 `category-delete-messages.test.ts`: the exact text of `delete.errors.SUBCATEGORY_NAME_TAKEN` in both languages, and every value of `CATEGORY_DELETE_REFUSAL_REASON` has one. Then add the texts:
  - en: "A subcategory has the same name as a category in the chosen place. Choose another place, or rename one of them first."
  - uk: "Підкатегорія має таку саму назву, як категорія в обраному місці. Оберіть інше місце або спершу перейменуйте одну з них."

## 4. Docs, archive and gates

- [ ] 4.1 Run the existing specs of B3 and see that no expectation in them changed.
- [ ] 4.2 `apps/api/AGENTS.md`, "Database": a name that is taken is read from the refusal of the unique constraint, not checked before, and it is not a reason to run the delete again. `packages/features/AGENTS.md`, `categories-manage`: the delete action refreshes the list also after a 422, and the dialog follows the list. `packages/shared/config/AGENTS.md`: `category` in the list of `api-limits/`.
- [ ] 4.3 Visual QA of the dialog with the new message, by `docs/ai/knowledge/visual-qa.md`.
- [ ] 4.4 Apply the delta to `docs/specs/categories/spec.md`, the added requirements directly after "An item that gets into a category while its delete runs is treated as a linked item", and move this folder to `docs/changes/archive/<YYYY-MM-DD>-category-delete-goes-on/`.
- [ ] 4.5 `pnpm --filter @supertool/e2e test:e2e --build src/specs/categories.spec.ts` is green.
- [ ] 4.6 `pnpm generate:client` leaves no change in the contract types and the client, and `apps/api/openapi.json` is the same as on `main`.
- [ ] 4.7 `pnpm gates` is green on the last commit of the branch.
