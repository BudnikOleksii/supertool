# Tasks

Story: #296

**Status code.** B1 asks for "the 422 validation answer of the API", but the API has no such answer: the global `ValidationPipe` rejects a body with 400 and the code `VALIDATION_ERROR`, and 422 `UNPROCESSABLE_ENTITY` is the answer of the business rules in the services. The same defect in `name`, `locale` and `defaultCurrency` was fixed with 400 (#145, T-97). This folder plans the validation answer as it is, 400. The owner accepted that on the story (C1): the answer is 400 `VALIDATION_ERROR`, not 422, and nothing is written.

Files that change:

- `apps/api/src/modules/transactions/dtos/`: `create-transaction.dto.ts`, `update-transaction.dto.ts`
- `apps/api/src/modules/transaction-categories/dtos/`: `create-category.dto.ts`, `delete-category.dto.ts`
- `apps/api/test/integration/`: `transactions-note.integration.spec.ts` (new), `transaction-categories.integration.spec.ts`
- `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`, `docs/specs/transactions/spec.md`, `docs/specs/categories/spec.md`, and this folder

Proof of each behaviour, all over HTTP, because only there the pipe and the status code take part. "Today" is read from the code, and the run on the unchanged DTOs confirmed it.

| Behaviour | Field and endpoint | Test | Today | Mark |
| --- | --- | --- | --- | --- |
| B1 | `note`, `POST /transactions` | 1.2, `transactions-note.integration.spec.ts` | 201, note `""` | fails on `main` |
| B1 | `note`, `PATCH /transactions/:id` | 1.3, same file | 200, the stored note is cleared | fails on `main` |
| B1 | `parentId`, `POST /transaction-categories` | 2.1, `transaction-categories.integration.spec.ts` | 201, a main category | fails on `main` |
| B1 | `reassignTransactionsToCategoryId`, `DELETE /transaction-categories/:id`, category without linked items | 2.2, same file | 204, deleted | fails on `main` |
| B1 | the same, category with transactions | 2.3, same file | 422 `UNPROCESSABLE_ENTITY` from the service | fails on `main`: another status and code |
| B2 | `note`, `POST` and `PATCH` | 1.4, 1.5 | 201 and 200, note `""` | regression guard |
| B2 | `parentId`, `POST` | 2.4 | 201, a main category | regression guard |
| B2 | `reassignTransactionsToCategoryId`, `DELETE` | 2.5, and the existing "rejects deleting a category with dependents when targets are missing (422)" | 204 without linked items, 422 with transactions | regression guard |

## 1. The note of a transaction

- [x] 1.1 Create `transactions-note.integration.spec.ts` with the set-up of `transactions-bulk-delete.integration.spec.ts` (booted app, HTTP client, signed-in user, one expense category). The existing `transactions.integration.spec.ts` calls the service directly and does not pass the pipe.
- [x] 1.2 Test (B1): `POST /api/v1/transactions` with a valid body and `note: null`. Expect 400, `ErrorCode.ValidationError`, a message in `details.messages` that names `note`, and no transaction of the user in the database.
- [x] 1.3 Test (B1): a stored transaction with the note "Lunch"; `PATCH` it with another amount and `note: null`. Expect the same answer, and the stored amount and note unchanged.
- [x] 1.4 Test (B2): `POST` without `note` answers 201 with the note `""`.
- [x] 1.5 Test (B2): `PATCH` of the transaction with the note "Lunch", without `note`, answers 200 with the note `""`. This is today's behaviour, and the form relies on it to clear a note (`build-transaction-request-body.ts` leaves an empty note out).
- [x] 1.6 Run the file on the unchanged DTOs and keep the answers of 1.2 and 1.3 for the PR body.
- [x] 1.7 In both DTOs, replace `@IsOptional()` on `note` with `@ValidateIf((_dto, value) => value !== undefined)`, as on `name` in `update-category.dto.ts`. `@ApiPropertyOptional` and the `?? ''` of the service stay.

## 2. The categories

- [x] 2.1 Test (B1): `POST /api/v1/transaction-categories` with `parentId: null`. Expect 400, `ErrorCode.ValidationError`, a message that names `parentId`, and no category in the list.
- [x] 2.2 Test (B1): `DELETE` of a category without linked items with `reassignTransactionsToCategoryId: null`. Expect the same answer for this field, and the category still in the list.
- [x] 2.3 Test (B1): the same for a category with a transaction (`seedDependentsScenario`). Expect the same answer, the category still in the list and its transaction still in it.
- [x] 2.4 Test (B2): `POST` without `parentId` answers 201 with `parentId: null`.
- [x] 2.5 Test (B2): `DELETE` of a category without linked items with the body `{}` answers 204, and the category is gone.
- [x] 2.6 Extend the existing test "rejects deleting a category with dependents when targets are missing (422)" (B2): the body has the code `ErrorCode.UnprocessableEntity`, and both categories and the transaction are still there. Run the file on the unchanged DTOs and keep the answers of 2.1 to 2.3 for the PR body.
- [x] 2.7 Make the change of 1.7 on `parentId` in `create-category.dto.ts` and on `reassignTransactionsToCategoryId` in `delete-category.dto.ts`. `reassignChildrenToParentId` keeps `@IsOptional()`: its contract documents `null` as the top level. The existing "moves children that have children to the top level on delete" stays green and unchanged.

## 3. Callers and contract

- [x] 3.1 Check that no frontend caller sends `null` in these fields, and write down how: `transaction-form/model/build-transaction-request-body.ts`, `categories-manage/api/create-create-category-action.ts`, `categories-manage/ui/category-list/use-delete-category.ts` (`buildReassignment`) in `packages/features/src/`, and the bindings in `packages/app-shell/src/server-actions/`. All leave an empty value out today. Checked by reading every call of `transactions.create`, `transactions.update`, `categories.create` and `categories.remove` of the `BackendApi` port, and the generated types: none of these fields accepts `null` under `strict`, so a caller that sends one fails `type-check`.
- [x] 3.2 `pnpm generate:client` (without a `.env`: `pnpm gates build --filter=@supertool/api`, then `pnpm --filter @supertool/adapter-backend-api generate:client`), then `git status --porcelain -- packages/shared/core/src/api-contract packages/adapters/backend-api/src/generated`. Expected empty, drift class `no-op`: the contract already documents the fields as optional and not nullable.

## 4. Docs and archive

- [x] 4.1 `DEBT-04`, row 19: the status becomes "done in #296", with the answer that the fields give now.
- [x] 4.2 Append the requirements of the two deltas to `docs/specs/transactions/spec.md` and `docs/specs/categories/spec.md`.
- [x] 4.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-optional-body-fields-answer-422/`.

## 5. Gates and PR body

- [x] 5.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 5.2 `pnpm gates` is green on the last commit of the branch.
- [x] 5.3 PR body notes: what `main` answered per field, the tests with their mark, the check of 3.1, the drift class of 3.2, the deviation from B1, and a true `Knowledge delta:` line (`none` when `apps/api/AGENTS.md` still describes `@ValidateIf` for this case).
