# Tasks

Story: #412

Write each test before its code, run it, and keep the failure for the PR body (A1). A test of a behaviour that already holds on `main` is listed there as such. The decisions are in `design.md`. "Rule" is a recurring transaction.

Files that change:

- `packages/shared/lib/src/focus-after-pending/` (new)
- `packages/entities/src/transaction/api/find-nearest-transaction-page.ts` (new); `packages/features/src/transaction-delete/api/create-delete-transaction-action/redirect-after-transaction-delete.ts`
- `packages/features/src/bulk-delete/`: `api/create-bulk-delete-transactions-action.ts`, `model/bulk-delete-result.ts`, both providers, the notice and its context, `ui/bulk-delete-area/{use-bulk-delete.ts,BulkDeleteArea.tsx,BulkDeleteConfirmDialog.tsx}`
- `packages/features/src/recurring-transaction-manage/ui/recurring-transaction-row-actions/`
- `packages/surfaces/src/transactions/ui/{TransactionsScreen,CategoryTransactionsScreen}.tsx`, `packages/surfaces/src/recurring-transactions/ui/RecurringTransactionsScreen.tsx`
- `packages/app-shell/src/server-actions/bulk-delete.ts`
- `apps/e2e/src/`: `support/` (one helper), `specs/{transactions,recurring-transaction-actions,recurring-transactions-bulk-delete}.spec.ts`
- docs: section 6

No change of the API, no new text: `errors.UNKNOWN` exists in both namespaces and both locales.

## Proof of each behaviour

In `packages/features/src/`: `provider` is `bulk-delete/ui/BulkDeleteProvider.test.tsx`, `rules provider` is `bulk-delete/ui/RecurringBulkDeleteProvider.test.tsx`, `action` is `bulk-delete/api/create-bulk-delete-transactions-action.test.ts`, `row` is `recurring-transaction-manage/ui/RecurringTransactionRowActions.test.tsx`. `screens` are `TransactionsScreen.test.tsx` and `CategoryTransactionsScreen.test.tsx` of `packages/surfaces/src/transactions/ui/`. The e2e files are in `apps/e2e/src/specs/`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `provider`; `transactions.spec.ts` | 2.1, 5.2 |
| B2 | `action` (which page); `provider` (opens it, both numbers); `screens` (the message stays with an empty list and with another page); `transactions.spec.ts` | 3.2 to 3.5, 5.3, 5.4 |
| B3 | `use-focus-after-pending.test.tsx`; `provider`; `rules provider`; `transactions.spec.ts`; `recurring-transactions-bulk-delete.spec.ts` | 1.1, 2.2, 5.2, 5.5 |
| B4 | `row`; `recurring-transaction-actions.spec.ts` | 4.1, 5.6 |
| B5 | `row`; `recurring-transaction-actions.spec.ts` | 4.2, 5.6 |

Acceptance criteria: A2 is the existing tests of these files, whose assertions about messages, links to sign-in and the selection stay unchanged. A3 is the CI job `i18n-parity`. A4 is 6.4.

## 1. The focus hook

- [x] 1.1 `use-focus-after-pending.test.tsx` in `lib`: the focus returns to the button when it was lost during the request; it stays where the user moved it; nothing happens on the first render. Move the hook there (`design.md` §3). The tests of `recurring-transaction-manage` stay unchanged and green.

## 2. The dialog of the bulk delete

- [x] 2.1 `provider`: the action rejects. The dialog stays open with the text of `UNKNOWN`, both rows stay selected, and a second confirm calls the action with the same ids and closes the dialog on a success. Put the catch into `use-bulk-delete.ts` (`design.md` §1). In `rules provider` the existing test "stays open with a message and the selection when the request gets no answer" stays green. Its mock of `next/navigation` needs `unstable_rethrow`.
- [x] 2.2 `provider` and `rules provider`: after a rejected request, after an error answer and after a total failure the focus is on the confirm button; a focus that was moved to another element during the request stays there. Use a held request and take the focus away with `blur()`, as the test "gives the focus back to its button" in `row` does, because jsdom does not blur a disabled button.
- [x] 2.3 `provider`: a rejection with the redirect error of Next.js shows no message and reaches an error boundary around the provider. Use the real `unstable_rethrow` here.

## 3. The partial result of transactions

- [x] 3.1 `find-nearest-transaction-page.test.ts` in the entity: the current page while it has rows, the last page when it has none, page 1 when nothing is left and when the read fails, the filters in the query. Move the count out of `redirect-after-transaction-delete.ts`; the tests of `transaction-delete` stay unchanged and green.
- [x] 3.2 `action`: the view has the place in the list. After a delete of at least one row, for both kinds of view: the same page is returned with today's `revalidatePath`; another page is returned without it; the count uses the month and the filters, or the category. No row deleted, and an error of the API: no read and no `revalidatePath`. Adapt `packages/app-shell/src/server-actions/bulk-delete.test.ts`.
- [x] 3.3 Rename `RecurringBulkDeleteNotice` and its context to `BulkDeleteNotice` and `BulkDeleteNoticeContext`, with `itemKind`. No assertion of the tests of the rules changes.
- [x] 3.4 `provider`, rendered inside `BulkDeleteNotice`: a partial result closes the dialog, selects nothing and shows both numbers, scrolled into view; the message goes away when the dialog is opened again and when the selection is cleared. With the same page in the answer the router is not called. With another page `router.replace` gets that page (page 1 without the param) and keeps the other search params, and `router.refresh` follows.
- [x] 3.5 `screens`: wrap the `Suspense` boundary of both screens in `BulkDeleteNotice` with the key of `design.md` §2 and pass the place in the list. After a partial result the message is still there when the screen is rendered again with an empty list, and with another page; it is gone with another month, and on the list by date also with another filter.

## 4. The row of a rule

- [x] 4.1 `row`: the pause and the resume reject. The row shows the text of `UNKNOWN` and the same button, enabled; the next press removes the message and calls the action again.
- [x] 4.2 `row`: the delete rejects. The dialog stays open with the text of `UNKNOWN`, and a second confirm calls the action again and closes the dialog on a success.
- [x] 4.3 `row`: for the pause and for the delete, a rejection with the redirect error of Next.js shows no message and reaches an error boundary around the row (`design.md` §1).

## 5. The browser

- [x] 5.1 A helper in `apps/e2e/src/support/` that aborts the `POST` requests of the page (`page.route`, the server actions) until the test restores the connection. All other requests go through.
- [x] 5.2 `transactions.spec.ts`: select two rows, lose the connection, confirm with the keyboard. The dialog stays with the message, its "Delete" has the focus, the list is still behind it and the address is the same. "Cancel" shows both rows still selected. Open the dialog again, restore the connection and confirm: both rows are gone.
- [x] 5.3 `transactions.spec.ts`, inside a category: select all its rows, with one of them deleted in another tab, and delete. The message with both numbers is in the viewport, above the text of the empty category.
- [x] 5.4 `transactions.spec.ts`: import so many income rows that page 2 of `type=income` has two (one more than `INCOME_ROWS_OVER_ONE_PAGE`). Select both, delete one of them in another tab, and delete. Page 1 with the same filter is shown, and the message with both numbers is in the viewport.
- [x] 5.5 `recurring-transactions-bulk-delete.spec.ts`: select two rules, lose the connection, confirm with the keyboard. The dialog stays with the message, and its "Delete" has the focus.
- [x] 5.6 `recurring-transaction-actions.spec.ts`: lose the connection. "Pause" leaves the row active, with the same next date and a message inside the row; "Delete" with a confirm leaves the dialog open with a message. Restore the connection: the confirm deletes the rule in one test, and "Pause" pauses it in the other.
- [x] 5.7 Run the three specs with `--build`. Visual QA (`docs/ai/knowledge/visual-qa.md`): the message above both lists of transactions and the message in the dialog, both themes, phone and desktop. No screen of the visual baselines changes.

## 6. Documents and gates

- [x] 6.1 `docs/architecture/target-architecture.md`: the content of `lib` (§1), the rows of the entity `transaction` and of the features `bulk-delete` and `transaction-delete` (§4), the list of the contexts that exist (the renamed one).
- [x] 6.2 `packages/shared/lib/AGENTS.md` (the hook), `packages/entities/AGENTS.md` (the reader), `packages/features/AGENTS.md` (`bulk-delete`, and where the focus hook of `recurring-transaction-manage` lives), `packages/surfaces/AGENTS.md` (both screens of transactions, the new name).
- [x] 6.3 Apply the delta to `docs/specs/transactions/spec.md` and `docs/specs/recurring-transactions/spec.md`, and move this folder to the archive.
- [x] 6.4 `pnpm gates` is green on the last commit.
