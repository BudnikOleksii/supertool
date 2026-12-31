# Tasks

Story: #451

Files that change:

- `packages/features/src/transaction-delete/ui/TransactionRowActions.tsx`, `ui/transaction-row-actions/use-delete-transaction.ts`
- `packages/features/src/categories-manage/ui/category-tree/DeleteCategoryDialog.tsx`
- `packages/features/src/delete-account/ui/DeleteAccountSection.tsx`, `ui/delete-account-section/use-delete-account.ts`
- `packages/entities/src/category/ui/CategoryPicker.module.scss`
- the tests below, `packages/features/AGENTS.md`, the living specs

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1, a transaction | `packages/features/src/transaction-delete/ui/TransactionRowActions.test.tsx`, and in a browser `apps/e2e/src/specs/transactions.spec.ts` |
| B1, a category | `packages/features/src/categories-manage/ui/category-tree/DeleteCategoryDialog.test.tsx`, and in a browser `apps/e2e/src/specs/categories.spec.ts` |
| B1, the account | `packages/features/src/delete-account/ui/DeleteAccountSection.test.tsx`, and in a browser `apps/e2e/src/specs/settings.spec.ts` |
| B1, a focus that the user moved | the same three unit test files |
| B2 | `packages/features/src/categories-manage/ui/category-tree/DeleteCategoryDialog.test.tsx`, and in a browser `apps/e2e/src/specs/categories.spec.ts` |
| B3 | `apps/e2e/src/specs/transactions.spec.ts` and `apps/e2e/src/specs/recurring-transaction-form.spec.ts` (jsdom has no real `:focus-visible` and loads no style of the module) |

## Steps

Run each new test before its code change and keep the failure for the pull request (A1). The cases of a focus that the user moved hold on `main` already; the pull request names them.

In the unit tests hold the request (`prepareDeferred`), focus the confirm button, confirm, and blur the button once it is disabled: jsdom keeps the focus on a disabled button. `BulkDeleteProvider.test.tsx`, "the focus after a bulk delete that fails", is the example, also for a focus that the user moved.

- [x] 1. B1, transaction. Tests in `TransactionRowActions.test.tsx`: the focus is on "Yes, delete" after an error and after a request without an answer; a focus on the dialog itself stays. Then `useFocusAfterPending(isPending)` of `@supertool/lib` in `useDeleteTransaction`, which returns `confirmRef`, and `ref={confirmRef}` on `AlertDialogAction`, as in `recurring-transaction-manage`.
- [x] 2. B1 and B2, category. Tests in `DeleteCategoryDialog.test.tsx`: the focus is on "Delete" after a failure that asks for nothing, after an `UNPROCESSABLE_ENTITY` that makes the dialog ask for a target, and after a rejected target; a focus that the user moved to a target field during the request stays. Then the same hook and the ref in `DeleteCategoryDialog`, as in `BulkDeleteConfirmDialog`: `useDeleteCategory` is at the limit of statements. B2 needs no second mechanism: the confirm button is the same element in both modes of the dialog.
- [x] 3. B1, account. Tests in `DeleteAccountSection.test.tsx`: the focus is on "Delete my account" after an error and after a request without an answer, when the user confirmed with the button; it stays in the email field when the user confirmed with Enter there. Then the same hook in `useDeleteRequest` and the ref in `DeleteAccountSection`.
- [x] 4. B1 in a browser, with `loseConnection` and the confirm button pressed with Enter, each case ending with `toBeFocused()` on the confirm button and the dialog still open:
  - `transactions.spec.ts`: in `failToDeleteOne`;
  - `categories.spec.ts`: in "keeps the chosen target while the connection is lost, and then deletes";
  - `settings.spec.ts`: a new case for the account delete, with the message "Failed to delete account. Please try again."; after `restoreConnection` a second Enter deletes the account.
- [x] 5. B2 in a browser, `categories.spec.ts`: in `confirmDeleteWithoutTarget`, after the first confirm the target field is visible and the confirm button has the focus. Check it before the second confirm, which sends no request and so would hide the defect.
- [x] 6. B3. A case in `transactions.spec.ts` and one in `recurring-transaction-form.spec.ts`: fill in everything except the category and save with a click of the mouse; the category has the focus, its list is closed, and its `box-shadow` is not `none`. Then in `CategoryPicker.module.scss` change `:focus-visible` to `:focus` in `.trigger` and in `.triggerError`; both, or the red border of the wrong field is lost under the focus. The colours of the ring stay. The filters of the list use the same trigger and get the same rule, as their `Select` has it already.
- [x] 7. Run the four changed e2e specs one by one, the first with `--build` (`apps/e2e/AGENTS.md`), and `src/specs/visual.spec.ts`. No file in `apps/e2e/baselines/` is expected to change: no baseline shows a focused category field.
- [x] 8. Knowledge delta: in `packages/features/AGENTS.md`, the sentence about `useFocusAfterPending` in the entry of `recurring-transaction-manage` also names `transaction-delete`, `categories-manage` and `delete-account`.
- [x] 9. Apply the three deltas to the living specs and move this folder to `docs/changes/archive/<YYYY-MM-DD>-keyboard-focus-after-failed-delete/`.
- [x] 10. `pnpm turbo run test --filter=@supertool/features --filter=@supertool/entities --force`.
- [x] 11. `pnpm gates` is green in the last commit of the branch (A2).
