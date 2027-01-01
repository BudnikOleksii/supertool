# A person saves a transaction and stays in the form for the next one

## What

A person who enters several receipts of one day has to open the form again after every save and set the date again. With this story the form of a new transaction gets a second button, "Save and add another". It saves the transaction, keeps the form open with the same type, currency and date, and says what was saved.

## Behaviour

1. The form of a new transaction shows the button "Save and add another" ("Зберегти й додати ще") between "Cancel" and "Add transaction". It is there for every way to open this form: from the list, from the dashboard and by "Duplicate". The form that edits a transaction does not have it.
2. When the person presses it with valid values, one transaction with these values is created and the form stays open. The type, the currency and the date keep their values. The amount, the category and the note are empty, and no field shows an error. The focus is on the amount.
3. In a form opened by "Duplicate" the button saves the copy, and then behaviour 2 applies: the next transaction starts without the amount, the category and the note of the copy.
4. After such a save a message at the start of the form, above the type, names the saved transaction: its amount with the currency, its category and its date with day, month and year. Example: "Saved: UAH 250.00, Groceries, Dec 30, 2026". Amount and date have the format of the list of transactions in the current language.
5. The message names only the last saved transaction. It goes away as soon as the person saves again with either button or with Enter, also when that save fails or a value is wrong. After the next successful "Save and add another" the message about the new transaction appears.
6. A screen reader announces the message each time, also when two saved transactions are the same.
7. "Add transaction" and Enter in a field work as today: they save and open the list on the saved transaction. This also holds after one or more saves with the second button.
8. While a save runs, both save buttons are disabled, whichever was pressed. Two quick presses create one transaction.
9. When a value is wrong, the second button sends nothing, shows the messages of the fields and moves the focus to the first wrong field, like "Add transaction". One mouse click on it counts, also when the amount or the date still has the focus.
10. When the save is refused, gets no answer or the session has ended, the form keeps every value and shows the same message as after "Add transaction". Transactions saved before stay saved.
11. A form that is opened again or reloaded starts with the date of today. After a reload of a form opened by "Duplicate" the copy is filled in again, as today.
12. After a save with the second button every list, total and dashboard that the person opens next holds the saved transaction, without a reload.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers a part of behaviours 7, 10 or 11 counts for that part.
2. An e2e test records three transactions dated yesterday without leaving the form and sets the date only once; the list then shows all three under yesterday.
3. An e2e test leaves the form with "Cancel" after a save with the second button and finds the saved transaction in the list of its month without a reload.
4. A test presses Enter in the amount and in the note and finds that the list opens, not the form for the next transaction.
5. On a screen of 360 by 640 pixels the message and the amount field are both visible after the save, without scrolling by the person, and no button text is cut off in English or Ukrainian.
6. A long category name wraps inside the message and does not make the page scroll sideways.
7. The texts exist in English and Ukrainian.
8. The API and its contract are unchanged, and the amount is a string in every place the change touches.
9. The line of `transaction-form` in the slice table of `docs/architecture/target-architecture.md` says that a create can also stay in the form.
10. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The name and the target of "Cancel" after a save: story `02-done-opens-the-saved-month`. Until then "Cancel" opens the list where it was before the form, as today.
- The form of a recurring transaction, a button that takes back a saved transaction, a list of all transactions saved since the form was opened, and a date remembered between two openings of the form: not planned.

## Notes

- Capability: `docs/specs/transactions/spec.md`, the requirements "The transaction form creates, copies and edits a transaction", "After a save the user returns to the view of the list" and "The first click on the save button of the transaction form counts".
- No risky path is touched.
- The code: `packages/features/src/transaction-form/`. The create action always ends in `redirect-to-saved-transaction.ts`, which is also the only place that refreshes the list (`revalidatePath`).
- `formatAmount` in `packages/shared/core/src/primitives/money/` and `formatTransactionDate` in `packages/entities/src/transaction/lib/` write the amount and the date of the list.
- Trap: Enter presses the first submit button in the order of the document. The new button stands before "Add transaction", so as a second submit button it would take over Enter.
- Trap: the focus moves from the bottom of the form to the amount. On a phone the browser may scroll only as far as the amount, and the message above it stays out of sight.
- Trap: a refresh of the page after the save also reads the source of a copy again. When it cannot be read at that moment, `TransactionNewScreen` shows an error in place of the form, and the message about the saved transaction would be lost.
- The operator of the e2e suite is read-only: a test that saves a transaction uses its own account (`apps/e2e/AGENTS.md`).
