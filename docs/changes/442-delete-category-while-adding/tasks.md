# Tasks

Story: #442

Read `design.md` first. Write each test before its code, run it, and keep the failure for the PR body (A1). "Rule" is a recurring transaction.

Files that change:

- `apps/api/src/modules/transaction-categories/`: `transaction-categories.repository.ts`, `transaction-categories.repository.spec.ts` (new), `transaction-categories.service.ts`, `transaction-categories.service.spec.ts` (its mock repository)
- `apps/api/src/database/check-is-missing-category.ts` and its spec, renamed to `check-is-category-link-refused.ts` and `.spec.ts`; the import in `apps/api/src/database/seeds/seed-transactions.ts`
- `apps/api/test/helpers/hold-rows.ts`
- `apps/api/test/integration/delete-category-race.integration.spec.ts` (new)
- `apps/api/AGENTS.md`, `docs/specs/categories/spec.md`, this folder

No migration, no change of a DTO, the API contract, the client, the frontend or the messages.

## Proof of each behaviour

`race` is `apps/api/test/integration/delete-category-race.integration.spec.ts` (Postgres, over HTTP).

| Behaviour | Proof | Steps |
|---|---|---|
| B1, a transaction and a rule, no target: 422, nothing moved or deleted | `race` | 1.2, 1.3 |
| B2, a transaction and a rule, a valid target: 204, the item is in the target | `race` | 1.4 |
| B3, a subcategory, no target: 422, nothing moved or deleted | `race` | 1.5 |
| B3, a subcategory, a valid target: 204, the subcategory is under the target or at the top level | `race` | 1.6 |

A1 is step 1.7 and 3.1, A2 is the delta of this folder applied in step 4.2, A3 is step 5.2.

## 1. The race, against Postgres

- [ ] 1.1 `hold-rows.ts`: add `holdRecurringTransaction` (`userId`, `categoryId`), a row that keeps the checks of the table: no end date, no `last_date`, a start date in 2099, so that the background job creates nothing. `holdImportedTransaction` and `holdCategory` with a `parentId` serve the other two cases.
- [ ] 1.2 `race`, B1, a transaction: the user has "Food" without items. Hold a new row in it, send the delete with `{}`, wait with `waitForBlockedConnections(pool, 1)`, then `commit()`. Release the held row in a `finally`, also when the wait fails. The answer is 422 with `UNPROCESSABLE_ENTITY`, "Food" is still there, and the item is in it.
- [ ] 1.3 `race`, B1: the same with a rule. One more case names a target for only one kind: "Food" has a stored subcategory, the request has `reassignChildrenToParentId` and no `reassignTransactionsToCategoryId`, and the held row is a transaction. The answer is 422 and the stored subcategory is still under "Food".
- [ ] 1.4 `race`, B2: a transaction and a rule, each with `reassignTransactionsToCategoryId` set to another category of the same type. "Food" already has a stored transaction, so the first run moves something before it is refused. The answer is 204, "Food" is gone, and the stored and the new item are in the target.
- [ ] 1.5 `race`, B3 without a target: a held subcategory of "Food" and a delete with `{}`. The answer is 422; "Food" and the new subcategory under it are there.
- [ ] 1.6 `race`, B3 with a target: `reassignChildrenToParentId` set to another main category, and to `null`. The answer is 204, "Food" is gone, and the new subcategory is under the target, or at the top level.
- [ ] 1.7 Run `race` before any change of `src/`: every case fails with 500. Keep the output for the PR body.

## 2. The refused foreign key

- [ ] 2.1 Rename the check and its spec as `design.md` says. In the spec add the foreign key of `recurring_transactions` (its name is cut to 63 characters, as for `transactions`) to the accepted ones, see it fail, then add the table to the constraint set. The refused cases stay.

## 3. The rerun

- [ ] 3.1 `transaction-categories.repository.spec.ts`, with a fake executor whose `transaction` is a mock: a refusal by a category foreign key runs the callback again in a new transaction and returns its result; five refusals end with the last error and no sixth run; any other error, a 422 of the callback included, is thrown after one run. Then write `runDeleteTransaction` with the limit as a named constant, and let `TransactionCategoriesService.delete` call it. `race` is green now; keep this output for the PR body too.
- [ ] 3.2 The existing specs stay green without a change of an expectation: `transaction-categories.service.spec.ts`, `transaction-categories.integration.spec.ts`, `import-deleted-category.integration.spec.ts`, `due-transactions.integration.spec.ts`.

## 4. Docs and archive

- [ ] 4.1 `apps/api/AGENTS.md`, "Database": the new file name in the paragraph on the import preview, and one line that says that the delete of a category runs again after such a refusal, why it does not lock the category first, and that its callback must therefore only use the repository it gets.
- [ ] 4.2 Apply the delta to `docs/specs/categories/spec.md`, directly after "A category is deleted after a confirmation, and its linked items are moved first", and move this folder to `docs/changes/archive/<YYYY-MM-DD>-delete-category-while-adding/`.

## 5. Gates

- [ ] 5.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [ ] 5.2 `pnpm gates` is green on the last commit of the branch.
