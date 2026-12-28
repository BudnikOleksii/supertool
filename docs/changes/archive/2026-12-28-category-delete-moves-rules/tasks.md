# Tasks

Story: #370

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `apps/api/src/modules/transaction-categories/`: `transaction-categories.repository.ts`, `transaction-categories.service.ts` and its spec
- `apps/api/test/integration/transaction-categories.integration.spec.ts`
- `apps/money-tracker/messages/{en,uk}/categories-manage.json`
- `packages/features/src/categories-manage/ui/`: `test-support/TestMessages.tsx`, `category-tree/DeleteCategoryDialog.test.tsx`
- `apps/e2e/src/specs/categories.spec.ts`
- `docs/specs/categories/spec.md`, this folder

No migration, no change of the API contract, and no change of `use-delete-category.ts` or `DeleteCategoryDialog.tsx`: the dialog already opens the choice after a 422.

## Proof of each behaviour

`http` is `apps/api/test/integration/transaction-categories.integration.spec.ts` (Postgres), `service` is `apps/api/src/modules/transaction-categories/transaction-categories.service.spec.ts`, `dialog` is `packages/features/src/categories-manage/ui/category-tree/DeleteCategoryDialog.test.tsx`, `e2e` is `apps/e2e/src/specs/categories.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `http`; `service` | 1.1, 2.1 |
| B2, all moved | `http`; `service` | 1.2, 2.2 |
| B2, or nothing | `http` | 2.3 |
| B3 | `http` | 2.4 |
| B4 | `http` | 2.2 |
| B5, the choice for a category that only rules use | `http` for the 422 of such a category, `dialog` for the choice after a 422 | 2.1, 3.1 |
| B5, the texts | `e2e`, with the real messages in both languages | 3.3 |

No e2e test can delete a category that a rule uses: a spec arranges its data through the UI only, and no screen creates a rule yet. The dialog gets the same 422 for transactions and for rules, so the two halves above cover it.

Acceptance criteria with a proof of their own: A2 is the test "deletes a category without linked items when no target is sent" in `http`, which exists and stays green; A3 is `pnpm i18n:parity` and step 3.3; A4 is step 5.1.

## 1. The service

- [x] 1.1 `service`: a category with rules and without transactions, deleted without a target, is refused with 422; nothing is moved or deleted. Then add `hasRecurringTransactions` to the repository and let `delete` ask for the target when the category has transactions or rules. The message of the 422 names both kinds.
- [x] 1.2 `service`: with a valid target, a category with only rules moves them and is deleted. Then add `reassignRecurringTransactions` to the repository, scoped by user and category like `reassignTransactions`.

## 2. Over HTTP, against Postgres

Create the rules through `POST /api/v1/recurring-transactions` with a start date in 2099, so that the next date does not depend on the day of the run.

- [x] 2.1 B1: a category with one rule and no transaction, deleted with `{}`, answers 422 with `UNPROCESSABLE_ENTITY`; the category and its rule are unchanged.
- [x] 2.2 B2 and B4: a category with two transactions and two rules, one with all values and one without `note` and `endDate`, and a rule in a third category. The delete with a target answers 204, the category is gone, and the transactions and both rules are in the target. `GET /api/v1/recurring-transactions/:id` of each moved rule, compared with the answer before the delete, differs only in `categoryId`, `categoryName`, `categoryParentName` and `updatedAt`. The rule in the third category is unchanged.
- [x] 2.3 B2, or nothing: a main category with a transaction, a rule and a subcategory, deleted with a valid `reassignTransactionsToCategoryId` and without `reassignChildrenToParentId`, answers 422. The transaction, the rule and the subcategory are still in it. This request fails after the moves, so it shows the rollback.
- [x] 2.4 B3: a category with only a rule, deleted with a target of the other type, an unknown one, one of another user and the category itself. Each answers 422 with `UNPROCESSABLE_ENTITY`, and the category and its rule are unchanged.

## 3. The dialog

- [x] 3.1 `dialog`: after a 422 for a category without subcategories, the dialog shows the field "Move transactions and recurring transactions to"; a confirm without a choice shows "Choose where to move the transactions and recurring transactions."; a confirm with a choice sends it as `reassignTransactionsToCategoryId`. Update `TestMessages.tsx` and the existing assertions on the old texts.
- [x] 3.2 Change two texts under `delete` in both files of `apps/money-tracker/messages/`:

  | Key | English | Ukrainian |
  |---|---|---|
  | `reassignTransactionsLabel` | Move transactions and recurring transactions to | Перемістити транзакції та регулярні транзакції до |
  | `errors.reassignTransactionsRequired` | Choose where to move the transactions and recurring transactions. | Оберіть, куди перемістити транзакції та регулярні транзакції. |

  The other texts of the dialog speak of "linked items" and stay true.
- [x] 3.3 `e2e`, on `/categories` and `/uk/categories`: a category with a transaction, created through the UI. Its delete opens the choice with the new label; a confirm without a choice shows the new message. On the English page the test then chooses a target, and the category is gone from the list. Run it with `pnpm --filter @supertool/e2e test:e2e --build src/specs/categories.spec.ts`.
- [x] 3.4 Look at the dialog with the longer label on a phone and a desktop, in both languages (`docs/ai/knowledge/visual-qa.md`): the label wraps or fits, and nothing leaves the dialog.

## 4. Docs and archive

- [x] 4.1 Apply the delta to `docs/specs/categories/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-category-delete-moves-rules/`.

## 5. Gates

- [x] 5.1 `pnpm turbo run test --filter=@supertool/api --force` and `pnpm turbo run test --filter=@supertool/features --force`, run as `pnpm gates test --filter=<package>`, which sets the environment; then `pnpm gates` is green on the last commit of the branch.
