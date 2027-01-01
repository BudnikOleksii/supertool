# Tasks

Story: #525

Files that change:

- `packages/features/src/transaction-form/`: `api/create-create-transaction-action.ts`, `model/transaction-form-state.ts` (new), `ui/TransactionForm.tsx`, `ui/TransactionForm.module.scss`, `ui/transaction-form/use-transaction-form.ts`, a private component for the message in `ui/transaction-form/`, and the tests
- `packages/app-shell/src/server-actions/`: `transaction-form.ts` (the type of the result), `transaction-form.test.ts` (its `INPUT` needs `afterSave`)
- `packages/surfaces/src/transactions/ui/`: `TransactionNewScreen.tsx`, its test, `transaction-new-screen/` (new), `test-support/messages.ts`
- `apps/money-tracker/messages/{en,uk}/transaction-form.json`
- `apps/e2e/src/specs/save-and-add-another.spec.ts` (new), `apps/e2e/src/support/` (`fillExpense` moves there from `transactions.spec.ts`, the links of the menu from `left-of-monthly-limit.spec.ts`)
- `docs/architecture/target-architecture.md`, `packages/features/AGENTS.md`, `packages/surfaces/AGENTS.md`, `docs/specs/transactions/spec.md`, and this folder

Nothing changes in `apps/api`, in the contract types, in `redirect-to-saved-transaction.ts`, in the update action and in `apps/e2e/baselines/`.

## Proof of each item

"Form test" is `TransactionForm.test.tsx`, "action test" is `create-create-transaction-action.test.ts`, "screen test" is `TransactionNewScreen.test.tsx`, "e2e" is `save-and-add-another.spec.ts`.

| Item | Proof |
|---|---|
| B1 | form test (2.1): new, copy, edit; e2e (4.2, 4.3, 4.4): opened from the list, the dashboard and by "Duplicate" |
| B2 | form test (2.2), action test (1.2), e2e (4.2) |
| B3 | form test (2.2, the copy), e2e (4.4) |
| B4 | form test (2.3), both languages; e2e (4.2) |
| B5 | form test (2.4): either button and Enter; Enter with a wrong value while the form stays open: e2e (4.5) |
| B6 | form test (2.3, 2.4): one `role="status"` element is in the form before, during and after a save, is empty while a save runs, and is filled again with the same text |
| B7 | e2e (4.5); action test (the existing tests of the redirect, with `openList`); form test (2.5) |
| B8 | form test (2.6), e2e (4.6) |
| B9 | form test (2.7), e2e (4.6) |
| B10 | form test (2.8), e2e (4.7); "Add transaction": "a save without an answer" and `expired-session.spec.ts` (exist) |
| B11 | opened again after a save dated in the past: e2e (4.3); reloaded after a save dated in the past, and the copy filled in again: e2e (4.4) |
| B12 | action test (1.2), e2e (4.3, 4.8) |
| A1 | this table |
| A2 | 4.2 |
| A3 | 4.3 |
| A4 | 4.5 |
| A5 | 4.9 |
| A6 | 4.10 |
| A7 | 2.1 and 2.3; CI job `i18n-parity` |
| A8 | `git diff --stat origin/main -- apps/api packages/shared/core` prints nothing; 1.2 expects the amount as a string |
| A9 | 5.1 |
| A10 | 5.5 |

## 1. The action

- [x] 1.1 `afterSave` in `CreateTransactionInput` and the type of the result (`design.md`). The existing action tests and `transaction-form.test.ts` of `app-shell` send `openList` and stay green.
- [x] 1.2 Test, then code: with `stayInForm` one transaction is created, `revalidatePath('/transactions')` is called, `redirect` and `findAll` are not, the amount is sent as `'12.50'` for the typed `12,5`, and the result holds the amount as the list writes it, the category with its parent and the date.
- [x] 1.3 Test: with `stayInForm` invalid input and an API error give the same error states as with `openList`, without `revalidatePath`.

## 2. The form

The tests stub `HTMLElement.prototype.scrollIntoView`: jsdom has none.

- [x] 2.1 The button and its texts: "Save and add another" / "Зберегти й додати ще". Test: the order "Cancel", "Save and add another", "Add transaction" in the new and the copied form; the edit form has no such button and no status element.
- [x] 2.2 After a successful save: type, currency and date are kept (test with income, a currency that is not the default, and a past date), amount, category and note are empty, no field is invalid, the focus is on the amount. As a table: a new and a copied form.
- [x] 2.3 The message above the type: `Saved: {amount}, {category}, {date}` / `Збережено: {amount}, {category}, {date}`, with `formatAmount`, `getCategoryLabel` and `formatTransactionDate`. Test the full text in both languages and that it has no `role="alert"` (form test), the amount in both languages, a main category and a subcategory (action test).
- [x] 2.4 The message goes away on a new save, as a table of "Save and add another", "Add transaction" and Enter in the amount: while the request runs, after an error, and with a wrong value (no action is called). Two equal saves in a row: empty in between, then the same text. After a different second save only the new one is named.
- [x] 2.5 After a save with the second button, "Add transaction" sends the new values with `openList` and the same `view` and `listPeriod`.
- [x] 2.6 Both buttons are disabled while a save of either one runs. Two presses without a wait between them, in all four orders of the two buttons, call the action once. After an answer with an error the next press is sent. The edit form: two presses on "Save changes" without a wait between them call the update action once.
- [x] 2.7 With wrong values the second button calls no action, shows the messages and focuses the first wrong field.
- [x] 2.8 As a table: refused, no answer, session ended. After one successful save, the second save keeps every value and shows the message (the link to sign-in for the ended session).
- [x] 2.9 Styles: the message wraps (`overflow-wrap: anywhere`), the empty status element takes no space, the row of buttons wraps.

## 3. The screen

- [x] 3.1 Screen test, then the component of `design.md`: save a copy with the second button, render the screen again with `copyFromResult: { status: 'error' }`; the message and the form for the next transaction stay. The same for the categories. The existing test for a failure on the first render stays green.

## 4. The browser tests

`save-and-add-another.spec.ts` uses `accountTest`. A click is `clickWithPressTime`. The first save with the second button is awaited through its message, never through the URL.

- [x] 4.1 Move `fillExpense` and its draft type to `src/support/`, used by both specs.
- [x] 4.2 Open the form from the list. Three transactions dated yesterday; the date is set once. The first two with the second button (check the message, the kept date, the empty fields and the focus), the last with "Add transaction". The list shows all three under yesterday. Yesterday can be in the month before: do not expect the current month.
- [x] 4.3 Open the form from the list of March 2024 (sample transactions), save one of that month with the second button, one click on "Cancel": the list holds it, without a reload. Then open the form from the dashboard: the date is today and the second button is there.
- [x] 4.4 "Duplicate" a transaction of March 2024 from the list of that month. Set the date to another day of March 2024, save with the second button: the amount, category and note are empty and the date is still the one that was set. Reload: the copy is filled in again, and the date is today, not the one that was set. "Cancel": the list of March 2024 holds the source and one copy.
- [x] 4.5 Enter in the amount and Enter in the note, each on a fresh form and after a save with the second button: the list opens with the transaction. A further case, where the form stays open: after a save with the second button the message is shown; press Enter in the empty amount. The message is gone, the messages of the fields appear, the form is still there and no request is sent.
- [x] 4.6 The second button, as in "the first click on the save button" of `transactions.spec.ts`: one click with a wrong amount and with a wrong date still focused gives the messages, the focus on the first wrong field and no request; one click after a corrected amount sends one request; a double click with right values sends one request.
- [x] 4.7 Save one with the second button, lose the connection, save another: the values and the error stay (`failToSave`). Restore, "Cancel": the list holds the first and not the second.
- [x] 4.8 Visit the dashboard, the view by category and the list, open the form, save one dated today with the second button. Go back with the browser: the list holds it. The view by category and the dashboard, opened through links, hold it too. No `goto` and no `reload` after the save.
- [x] 4.9 At 360×640, in English and Ukrainian: after the save the message and the amount are wholly in the viewport (`toBeInViewport({ ratio: 1 })`) without a scroll by the test after the click. At 360, 768 and 1440 px, in both languages: no button text is cut off and the page does not scroll sideways.
- [x] 4.10 At 360 px, with both names of `LONG_CATEGORY_BY_KIND`: the name wraps inside the message (`checkHasSideOverflow`, `checkIsInside`) and the page does not scroll sideways.

## 5. Docs, archive and gates

- [x] 5.1 `docs/architecture/target-architecture.md`, the line of `transaction-form` in the slice table: a create can also stay in the form for the next transaction. The two examples of this action under "Mutations" show `Promise<ActionState>`: give them the new type of the result and `afterSave`.
- [x] 5.2 `packages/features/AGENTS.md`, the line of `transaction-form/`: `afterSave`, why the second button is no submit button, the status element that is always there. `packages/surfaces/AGENTS.md`, the line of `transactions/`: what keeps the form when a refresh cannot read its data.
- [x] 5.3 Apply the delta to `docs/specs/transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-save-and-add-another/`.
- [x] 5.4 `pnpm --filter @supertool/e2e test:e2e --build src/specs/save-and-add-another.spec.ts src/specs/transactions.spec.ts` is green.
- [x] 5.5 `pnpm gates` is green on the last commit of the branch.
