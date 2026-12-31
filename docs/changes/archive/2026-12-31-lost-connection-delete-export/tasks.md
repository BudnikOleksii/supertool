# Tasks

Story: #438

Write each test before its code, run it, and keep the output of the failure and of the pass for the PR body (A1).

The three hooks await their action inside `startTransition` without a catch, so a rejected call reaches the error boundary. `requestAction` of `@supertool/lib/src/i18n-navigation/request-action` (#437) already solves this: it answers `{ status: 'error', code: 'UNKNOWN' }` and throws a redirect on. The hooks already show that code. The redirect matters for the transaction: its successful delete ends in one, so a plain `catch` would be a defect.

Files that change:

- `packages/features/src/transaction-delete/ui/transaction-row-actions/use-delete-transaction.ts` and `ui/TransactionRowActions.test.tsx`
- `packages/features/src/categories-manage/ui/category-tree/use-delete-category.ts` and `DeleteCategoryDialog.test.tsx` next to it
- `packages/features/src/transactions-export/ui/export-menu/use-export-menu.ts` and `ui/ExportMenu.test.tsx`
- `apps/e2e/src/specs/{transactions,categories,export}.spec.ts`
- the three living specs of the delta

No change of the API and no new text: `errors.UNKNOWN` exists for all three in both locales. `requestAction` stays as it is.

## Proof of each behaviour

The unit tests are in `packages/features/src/`, the browser tests in `apps/e2e/src/specs/`. Only a browser test can show that the page stays.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `transaction-delete/ui/TransactionRowActions.test.tsx`; `transactions.spec.ts` | 1.1, 2.1 |
| B2 | `categories-manage/ui/category-tree/DeleteCategoryDialog.test.tsx`; `categories.spec.ts` | 1.2, 2.2 |
| B3 | `transactions-export/ui/ExportMenu.test.tsx`; `export.spec.ts` | 1.3, 2.3 |

Acceptance criteria: A1 is the tests of sections 1 and 2, A2 is 3.3.

## 1. The hooks

In each test the action rejects with `TypeError('Failed to fetch')`. After the test fails, wrap the call of the action in the hook with `requestAction`. Only the call goes inside: `downloadBlob` of the export stays outside.

- [x] 1.1 `TransactionRowActions.test.tsx`: the dialog stays open with the text of `UNKNOWN` and "Yes, delete" is enabled. A second confirm calls the action again with the same input, and the dialog closes when it succeeds.
- [x] 1.2 `DeleteCategoryDialog.test.tsx`: without targets, the dialog stays open in the same mode with the text of `UNKNOWN`, `onClose` is not called and "Delete" is enabled. With both targets chosen, the dialog keeps them; a second confirm sends the same targets again and calls `onClose` when it succeeds.
- [x] 1.3 `ExportMenu.test.tsx`: the text of `UNKNOWN` is shown, nothing is downloaded, the button is enabled and has the focus. A second export downloads the file and the message is gone.

## 2. The browser

Each test uses `loseConnection` and `restoreConnection` of `support/lost-connection.ts`. `failToSave` does not fit: it looks for the message in `main`, and the message of a delete is in the `alertdialog`.

- [x] 2.1 `transactions.spec.ts`: on the sample list, lose the connection, choose "Delete" on one row and confirm. The dialog shows "Something went wrong. Please try again.", the address is unchanged. After "Cancel" the list has all its rows. Open the dialog again, fail once more, restore the connection and confirm in the same dialog: only this row is gone.
- [x] 2.2 `categories.spec.ts`: "Food" with an expense, and "Pets". Open the dialog of "Food" with `confirmDeleteWithoutTarget`, choose "Pets", lose the connection and confirm. The dialog shows "Something went wrong. Please try again." and the field still shows "Pets". Restore the connection and confirm without choosing again: only "Pets" is left in the list.
- [x] 2.3 `export.spec.ts`: lose the connection and choose "Export as CSV". "The export couldn’t be created. Please try again." is shown, the address is unchanged and the rows of the list are still there. Restore the connection and export again: the file is downloaded and the message is gone.
- [x] 2.4 Run the three specs with `--build`. The existing "deletes a single transaction after confirmation" stays green: it proves that the redirect of a successful delete still works. Visual QA (`docs/ai/knowledge/visual-qa.md`) of the three messages, both themes, phone and desktop. No screen of the visual baselines changes.

## 3. Documents and gates

- [x] 3.1 No architecture document changes: `docs/architecture/target-architecture.md` §9 and `packages/features/AGENTS.md` already state the rule that these hooks now follow. `apps/storybook/AGENTS.md` does change: `CategoryTree` now loads `requestAction`, which imports `next/navigation`, and Vite cannot load that, so Storybook gets a stub (`.storybook/next-navigation-stub.ts`). The PR body names it as the knowledge delta.
- [x] 3.2 Apply the delta to the three living specs and move this folder to the archive.
- [x] 3.3 `pnpm gates` is green on the last commit.
