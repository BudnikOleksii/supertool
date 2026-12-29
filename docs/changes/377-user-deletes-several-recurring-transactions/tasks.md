# Tasks

Story: #377

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `packages/shared/core/src/ports/backend-api.ts`; `packages/adapters/backend-api/src/create-recurring-transactions-api.ts` with `create-backend-api.test.ts`; `packages/port-fakes/src/create-fake-backend-api.ts`
- `packages/entities/src/recurring-transaction/api/find-nearest-recurring-transaction-page.ts` (new); `packages/features/src/recurring-transaction-manage/api/show-list-after-change/`
- `packages/features/src/bulk-delete/` (`design.md` §1)
- `packages/features/src/recurring-transactions-list/ui/`: `recurring-transaction-list-slots.ts`, `RecurringTransactionListServer`, `RecurringTransactionCard` and its styles
- `packages/surfaces/src/recurring-transactions/ui/`: `RecurringTransactionsScreen.tsx`, `test-support/messages.ts`
- `packages/app-shell/src/server-actions/bulk-delete.ts`
- `apps/money-tracker/`: `messages/{en,uk}/bulk-delete.json`, `src/app/[locale]/transactions/recurring/page.tsx`, `src/i18n/bulk-delete-messages.test.ts` (new)
- `apps/e2e/src/`: `specs/recurring-transactions-bulk-delete.spec.ts` (new), `specs/recurring-transactions.spec.ts`, `support/recurring-transactions.ts`
- docs: see section 7

No change of the API or of the generated client, no new namespace. One new `devDependency`, `intl-messageformat` in the version that `next-intl` uses: `next-boundaries/allowed-modules` keeps `next-intl` out of a test in `apps/money-tracker/src/i18n/`.

## Proof of each behaviour

In `packages/features/src/bulk-delete/`: `provider` is `ui/RecurringBulkDeleteProvider.test.tsx` (rendered inside `RecurringBulkDeleteNotice`), `action` is `api/create-bulk-delete-recurring-transactions-action.test.ts`. `list` is `RecurringTransactionListServer.test.tsx` and `row` is `RecurringTransactionCard.test.tsx` of `recurring-transactions-list`. `screen` is `RecurringTransactionsScreen.test.tsx`. `messages` is `apps/money-tracker/src/i18n/bulk-delete-messages.test.ts`. `e2e` is `apps/e2e/src/specs/recurring-transactions-bulk-delete.spec.ts`, `e2e-list` is `recurring-transactions.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `row` (a checkbox in every row); `provider` (the bar, its number, select and deselect all, clear); `e2e`; `e2e-list` (the bar on a phone) | 4.1, 5.1, 6.1, 6.3 |
| B2 | `provider` (the dialog, "Cancel" keeps the selection); `messages` (the number and the sentence about the created transactions); `e2e` | 1.2, 4.2, 6.1 |
| B3 | `action` (which page, with and without a filter); `provider` (the new page in the address with the filter kept, nothing selected); `e2e` (the rules are gone, the filter stays) | 3.2, 4.3, 6.1 |
| B4 | `action` (101 ids and no id are refused, 100 are sent); `provider` (the selection stops at 100 and says so) | 3.1, 4.1 |
| B5 | `provider` (both results, nothing selected); `screen` (the message stays when the list is empty and when the page changes); `e2e` (some rules are gone) | 4.4, 5.3, 6.2 |
| B6 | `provider` (Escape and "Cancel" while it runs, the message, the link to sign-in, the selection, both ways the message goes away) | 4.5 |

Acceptance criteria with a proof of their own: A1 is 6.1; A2 is 2.1 and the unchanged `apps/e2e/src/specs/transactions.spec.ts`; A3 is `messages` (1.2) and the CI job `i18n-parity`; A4 is 6.1 (the keyboard), 6.3 (the phone) and the visual QA of 6.5; A5 is 7.4.

## 1. The port and the texts

- [ ] 1.1 `create-backend-api.test.ts`: `recurringTransactions.bulkDelete` sends `POST …/recurring-transactions/bulk-delete` with `{ idList }` and returns the number and the failed list. Then add the method to the port, the adapter and the fake, and rebuild `core`.
- [ ] 1.2 `messages`: format the real texts of both locales (`intl-messageformat`, the formatter inside `next-intl`): `recurring.confirmBody`, `recurring.partial` and `recurring.totalFailure` for 1, 2 and 5, in Ukrainian for 21 too. Then add the section `recurring` to `bulk-delete.json` in both locales:

| Key | en | uk |
|---|---|---|
| `selectRow` | Select recurring transaction | Вибрати регулярну транзакцію |
| `confirmTitle` | Delete recurring transactions? | Видалити регулярні транзакції? |
| `confirmBody` | Delete {count, plural, one {# recurring transaction} other {# recurring transactions}}? The transactions already created stay. This action cannot be undone. | Видалити {count, plural, one {# регулярну транзакцію} few {# регулярні транзакції} many {# регулярних транзакцій} other {# регулярної транзакції}}? Уже створені транзакції залишаться. Цю дію неможливо скасувати. |
| `partial` | Deleted {deleted, plural, one {# recurring transaction} other {# recurring transactions}}. Not deleted, because no longer there: {failed}. | Видалено {deleted, plural, one {# регулярну транзакцію} few {# регулярні транзакції} many {# регулярних транзакцій} other {# регулярної транзакції}}. Не видалено, бо більше не існує: {failed}. |
| `totalFailure` | {failed, plural, =1 {The recurring transaction was not deleted, because it no longer exists.} other {None of the # recurring transactions was deleted, because they no longer exist.}} | {failed, plural, =1 {Регулярну транзакцію не видалено, бо її більше не існує.} one {Жодну з # регулярної транзакції не видалено, бо їх більше не існує.} few {Жодну з # регулярних транзакцій не видалено, бо їх більше не існує.} many {Жодну з # регулярних транзакцій не видалено, бо їх більше не існує.} other {Жодну з # регулярної транзакції не видалено, бо їх більше не існує.}} |
| `overCap` | You can select up to {cap} recurring transactions at once. | Одночасно можна вибрати не більше ніж {cap} регулярних транзакцій. |

## 2. The shared parts, without a change for the user

- [ ] 2.1 Move `ui/bulk-delete-provider/` to `ui/bulk-delete-area/` and take `BulkDeleteArea` and `BulkDeleteMessage` out of `BulkDeleteProvider` (`design.md` §1). The label of the checkbox comes from the context. The tests of the slice and of the two screens of transactions stay as they are, except for the directory; no assertion and no test message changes.
- [ ] 2.2 `find-nearest-recurring-transaction-page.test.ts` in the entity: the current page while it has rows, the last page when it has none, page 1 when nothing is left, the pages of the filtered list, the current page when the read fails. Move the function out of `show-list-after-change`; the tests of `recurring-transaction-manage` stay unchanged and green.

## 3. The action

It takes `{ idList, view: { status, page, locale } }`, where the view is the place in the list, and answers with `RecurringBulkDeleteResult`: a `BulkDeleteResult` that in a success also has `page`.

- [ ] 3.1 No id and 101 ids are answered with `VALIDATION_ERROR` without a request; 100 ids are sent.
- [ ] 3.2 After a delete of at least one rule, with and without a filter, the table of `design.md` §3: the current page with both paths revalidated; another page without a revalidation; a failed read of the list. A partial result returns the failed list and follows the same table.
- [ ] 3.3 No rule deleted, and an API error (`UNAUTHORIZED`, an unknown one): no read of the list, no revalidation; the error comes back with its code.
- [ ] 3.4 `server-actions/bulk-delete.ts`: the binding `bulkDeleteRecurringTransactions` with its test (the ports of the request reach the action).

## 4. The provider of the rules

Stub `scrollIntoView` in the tests; hold a request pending with `prepareDeferred`; the router is a mock.

- [ ] 4.1 The bar with the number, select and deselect all, clear; a selected row that leaves the list leaves the selection; over 100 rows the selection stops at the limit and names it.
- [ ] 4.2 The dialog names the number; "Cancel" calls no action and keeps the selection.
- [ ] 4.3 A success hands the ids and the view to the action, closes the dialog and clears the selection. With the same page in the answer the router is not called. With another page `router.replace` gets that page and keeps the status, page 1 without the param, and `router.refresh` follows.
- [ ] 4.4 A partial result closes the dialog, selects nothing and shows both numbers; the message stays when the provider unmounts, and goes away when the dialog is opened again and when the selection is cleared. When none was deleted, the dialog stays open with its message, nothing is selected, and the list is read again on close.
- [ ] 4.5 While the delete runs, Escape and "Cancel" do not close the dialog. An unknown error shows its text and `UNAUTHORIZED` the link to sign-in; the dialog stays open and the rows stay selected. The message goes away on the next confirm, before the answer, and when the dialog is opened again.

## 5. The row, the screen and the page

- [ ] 5.1 `row` and `list`: the slots `renderSelect({ id })` and `renderSelectionArea({ visibleIdList, children })`, typed in `recurring-transaction-list-slots`; the checkbox comes first in the row, for every status; the area is around the rows and the pagination and gets the ids of the page. No area without rows. `RecurringTransactionCard` stays a server component.
- [ ] 5.2 `screen`: a delete of two selected rows calls the action with their ids, the filter, the page and the locale. The page passes `bulkDeleteRecurringTransactionsAction`.
- [ ] 5.3 `screen`: after a partial result the message is still there when the screen is rendered again with an empty list, and with another page (`startTransition`, as in the test of the placeholder); with another status it is gone.

## 6. The browser

- [ ] 6.1 `e2e` with `accountTest`: split `createRuleOfToday` in the support file, so that one category gets several rules. Three rules with different amounts, all from today. On `?status=active`, with the keyboard alone: select two rows with Space, open the dialog from the bar with Enter; it says "Delete 2 recurring transactions?" and that the created transactions stay; "Cancel" keeps both selected; open it again and confirm. Only the third rule is left, the bar is gone, the address still has `?status=active`. `/transactions?period=<month of the start date>` has the three transactions of today. Wait for the full remaining list, not for a hidden row (`apps/e2e/AGENTS.md`).
- [ ] 6.2 `e2e` with `PHONE_VIEWPORT`: two rules, and a second tab of the same context deletes one. In the first tab select all and delete: the dialog closes, the message says that one was deleted and one was not, it is in the viewport, and the list says that there are no recurring transactions. No sideways overflow.
- [ ] 6.3 `e2e-list`, in both locales on a phone: add the checkbox to the values of the first row in "fits a phone"; select the first row and then all: the bar with "50" and its three buttons are inside the viewport, and the page has no sideways overflow. The operator is read-only: do not open a delete that you confirm.
- [ ] 6.4 Run the four specs of the recurring transactions and `transactions.spec.ts` with `--build`. No screen of the visual baselines changes.
- [ ] 6.5 Visual QA (`docs/ai/knowledge/visual-qa.md`): both themes, phone and desktop, for selected rows, the bar, the dialog, its message and the message above the list. Look also at what no spec can do, because the operator is read-only and a new account cannot get 51 rules through the pages: on a disposable database with more than 50 rules, select all rows of page 2 with one of them deleted in another tab, and delete. Page 1 with the same filter is shown, and the message is visible. Write in the PR body what you saw.

## 7. Documents and gates

- [ ] 7.1 `docs/architecture/target-architecture.md`: §4 the rows of the entity `recurring-transaction` and of the features `bulk-delete` and `recurring-transactions-list`; §5 `bulkDelete` of `RecurringTransactionsApi`; the list of the contexts that exist (the one of the notice is new); §15 `bulk-delete` in the row `recurring-transactions`. `packages/{entities,features,surfaces}/AGENTS.md`: their lists of slices, and in `features` why the message lives above the list.
- [ ] 7.2 `pnpm turbo run test --filter=@supertool/entities --filter=@supertool/features --filter=@supertool/surfaces --filter=@supertool/app-shell --filter=@supertool/adapter-backend-api --filter=@supertool/money-tracker --force`.
- [ ] 7.3 Apply the delta to `docs/specs/recurring-transactions/spec.md`, and let its Purpose say that the user also deletes several rules at once from the list. Move this folder to the archive.
- [ ] 7.4 `pnpm gates` is green on the last commit.
