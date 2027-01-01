# Tasks

Story: #526

Files that change:

- `packages/features/src/transaction-form/`: `model/transaction-form-state.ts`, `model/build-saved-transaction-query.ts` (new), `api/redirect-to-saved-transaction/redirect-to-saved-transaction.ts`, `api/create-create-transaction-action.ts`, `api/create-open-saved-transaction-action.ts` (new), `ui/TransactionForm.tsx`, `ui/transaction-form/use-transaction-save.ts`, `ui/transaction-form/send-form-request.ts` (new), `ui/transaction-form/use-transaction-form.ts`, and the tests
- `packages/app-shell/src/server-actions/transaction-form.ts` and its test
- `packages/surfaces/src/transactions/ui/`: `TransactionNewScreen.tsx`, its test, `test-support/messages.ts`; the test of `TransactionEditScreen` when its mock of the navigation needs `useRouter`
- `apps/money-tracker/src/app/[locale]/transactions/new/page.tsx`, `apps/money-tracker/messages/{en,uk}/transaction-form.json`
- `apps/e2e/src/specs/done-opens-saved-month.spec.ts` (new), `apps/e2e/src/specs/save-and-add-another.spec.ts` ("Cancel" after a save is now "Done"), `apps/e2e/src/support/` (`importRows` and its row builder move there from `transactions.spec.ts`)
- `docs/architecture/target-architecture.md`, `packages/features/AGENTS.md`, `docs/specs/transactions/spec.md`, and this folder

Nothing changes in `apps/api`, in the contract types, in the update action and in `apps/e2e/baselines/`.

## Proof of each item

"Form test" is `TransactionForm.test.tsx`, "action test" is `create-open-saved-transaction-action.test.ts`, "redirect test" is `redirect-to-saved-transaction.test.ts`, "e2e" is `done-opens-saved-month.spec.ts`.

| Item | Proof |
|---|---|
| B1 | form test (the existing "the way back without a save" and "leads back to its place with "Cancel""), form test (2.2: after a failed first save) |
| B2 | form test (2.2, both languages; 2.3), e2e (4.2, 4.5) |
| B3 | action test (1.3), redirect test (exists: month, view, page, all months), form test (2.4), e2e (4.2, 4.3, 4.7) |
| B4 | form test (2.4), e2e (4.4) |
| B5 | hidden, deleted (the row is not in the list) and a list that cannot be read: redirect test (exists) and action test (1.3); no answer: form test (2.5), e2e (4.5); deleted in the meantime: e2e (4.6) |
| B6 | e2e (4.4) |
| B7 | form test (2.4: the create action is not called again), e2e (4.4) |
| B8 | form test (2.7), e2e (4.2: the focus is in the empty amount, one click, no message) |
| B9 | form test (2.2: a copied form; the edit form), e2e (4.6) |
| A1 | this table |
| A2 | 4.2 |
| A3 | 4.3 |
| A4 | 4.5 |
| A5 | 4.8 |
| A6 | 2.1; CI job `i18n-parity` |
| A7 | 5.4 |

## 1. The action

- [x] 1.1 `model/build-saved-transaction-query.ts` with its test (a month, all months with and without a month, page 1 and a later page); `redirectToSavedTransaction` uses it, and its existing tests stay green unchanged.
- [x] 1.2 `SavedTransaction` gets `id` and `type`. Test in `create-create-transaction-action.test.ts`: the result of `stayInForm` holds them, and `findAll` is still not called.
- [x] 1.3 Test, then `createOpenSavedTransactionAction`: a row on the second page opens page 2 of its month with the view; a row that is not in the list and a failed read open the first page; all months stay on; `create` and `update` are not called.
- [x] 1.4 The binding `openSavedTransaction` in `app-shell`, with its test.

## 2. The form

- [x] 2.1 The text `done`: "Done" / "Готово" in both locales. The prop `openSavedAction` of the create target.
- [x] 2.2 Test, then code: "Cancel" is a link before a save, and still after a first save that fails or has a wrong value. After a successful "Save and add another" the button in its place (first of the three) is "Done" / "Готово", and no "Cancel" is left. As a table: a new and a copied form. The form that edits always has "Cancel".
- [x] 2.3 Test: after a successful save, a second one that is refused, gets no answer, or finds the session ended leaves "Done", and "Done" sends the first transaction.
- [x] 2.4 Test: after two saves of different months, the later date first, "Done" calls the action once with the `id`, `date` and `type` of the one saved last, the `view` and the `listPeriod`. Values entered for the next transaction are not sent, and `createAction` is not called again.
- [x] 2.5 Test: when the action of "Done" rejects without an answer, `router.push` gets the first page of the month with the view; the same from all months. No error message is shown.
- [x] 2.6 Test: "Done" pressed while a second save runs calls its action only after the answer, with the second transaction when it was saved and with the first when it failed. Two presses on "Done" without a wait call the action once. While "Done" runs, "Save and add another" and "Add transaction" send nothing, and the entered values and the message stay.
- [x] 2.7 Test: the press of the mouse on "Done" leaves the focus in the amount (a row in the table of "a press of the mouse on an action of the form").

## 3. The screen

- [x] 3.1 `TransactionNewScreen` takes `openSavedTransactionAction` and the page passes it. Screen test: save with the second button, press "Done", the action of the host is called with the saved transaction and the place of the list.

## 4. The browser tests

`done-opens-saved-month.spec.ts` uses `accountTest`. A save with the second button is awaited through its message. A click is `clickWithPressTime`.

- [x] 4.1 Move `importRows` with its row type and builder to `src/support/`, used by `transactions.spec.ts` too. In `save-and-add-another.spec.ts` press "Done" in place of "Cancel" after a save. In its test of the copy, "Cancel" after the reload stays and proves that a reload brings the name back.
- [x] 4.2 From the list of a month later than March 2024, filtered by type expense, open the form and save two transactions of March 2024. Before the click: the focus is in the empty amount. One click on "Done" with the mouse: the list of March 2024 holds both, and the address has the same type. That no field message appears between the press and the list: press the mouse (`mouse.down`) on "Done", check that no field message is there and the focus is still in the amount, release it, and the list opens.
- [x] 4.3 Import more than 50 rows of March 2024, all later than the date of the new one. Save it with the second button, "Done": the address has `page=2` and the list shows it.
- [x] 4.4 From the dashboard: save one of March 2024, then one of January 2024, enter an amount and a note for a third. "Done": the list of January 2024 without `type`, `categoryId` and `search`, with the second transaction and not the third.
- [x] 4.5 Save one, lose the connection, save another (`failToSave`): the button is "Done". Restore, "Done": the list holds the first and not the second. A second case: the connection is lost at the press on "Done" (`loseConnection` stops only the action), and the first page of the month opens with the filter.
- [x] 4.6 "Duplicate" a transaction of March 2024, save with the second button, delete the saved one in a second page of the same browser context, "Done": the first page of its month is shown without it.
- [x] 4.7 From all months, turned on from March 2024: save one of January 2024, "Done": "All months" is on and the list holds it.
- [x] 4.8 With the keyboard alone: after a save, Tab from the amount to "Done", found by role `button` and name `Done`; Enter opens the list. The same with Space.
- [x] 4.9 Extend "shows the whole text of every button" in `save-and-add-another.spec.ts`, in both languages at 360, 768 and 1440 px: after a save, with "Done" / "Готово".

## 5. Docs, archive and gates

- [x] 5.1 `docs/architecture/target-architecture.md`, the line of `transaction-form` in the slice table: after such a create the exit leads to the transaction saved last. `packages/features/AGENTS.md`, the line of `transaction-form/`: the new action, `model/build-saved-transaction-query`, the shared queue of saves and "Done", and that "Cancel" is a link and "Done" a button.
- [x] 5.2 Apply the delta to `docs/specs/transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-done-opens-saved-month/`.
- [x] 5.3 `pnpm --filter @supertool/e2e test:e2e --build src/specs/done-opens-saved-month.spec.ts src/specs/save-and-add-another.spec.ts src/specs/transactions.spec.ts` is green.
- [x] 5.4 `pnpm gates` is green on the last commit of the branch.
