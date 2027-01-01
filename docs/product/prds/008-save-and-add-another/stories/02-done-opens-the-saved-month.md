# "Done" closes the form and opens the month of the last saved transaction

Depends on: 01-save-and-add-another

## What

After "Save and add another" the form of a new transaction stays open, and its exit is still called "Cancel". That sounds as if the saved transactions would be cancelled too, and it opens the list where it was before, which can be another month. With this story the button is called "Done" after the first such save and opens the list on the last saved transaction.

## Behaviour

1. Until something was saved with "Save and add another", the form shows "Cancel", which opens the list with the month, page and filters from before the form, as today.
2. After the first successful save with "Save and add another", the same button in the same place is called "Done" ("Готово"). It keeps this name until the form is left or reloaded, also when a later save fails.
3. "Done" opens the list in the same place that "Add transaction" would have opened for the last saved transaction: the month of its date, with the type, category, search and sorting that the list had when the form was opened, on the page that holds the transaction.
4. When the person saved transactions of several months, "Done" opens the month of the one that was saved last, not of the latest date.
5. When the filters hide the last saved transaction, when it was deleted in the meantime, or when its page cannot be found out, "Done" opens the first page of that month with the same filters.
6. When the form was opened from the dashboard, "Done" opens the list on the month of the last saved transaction, without filters.
7. "Done" saves nothing and asks nothing: values already entered for the next transaction are dropped, like with "Cancel" today.
8. One press on "Done" is enough, also when the focus is in the empty amount field. No error message of a field appears between the press and the list.
9. In a form opened by "Duplicate" the button behaves the same. In the form that edits a transaction it is always "Cancel".

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers a part of behaviour 1 or 9 counts for that part.
2. An e2e test opens the form from a list filtered by type, saves two transactions of an earlier month with "Save and add another", presses "Done" once with the mouse, and finds both in the list of that month with the same filter.
3. A test saves a transaction that stands on the second page of its month, and "Done" opens the second page.
4. A test lets a save fail after a successful one and finds "Done", which leads to the successful one.
5. "Done" is reached and pressed with the keyboard alone, and its name is read by a screen reader.
6. The text exists in English and Ukrainian.
7. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The second save button and the message about the saved transaction: story `01-save-and-add-another`.
- A return to the dashboard, and a question before entered values are dropped: not planned.

## Notes

- Capability: `docs/specs/transactions/spec.md`, the requirements "The transaction form leads back to the same place in the list" and "After a save the user returns to the view of the list".
- No risky path is touched.
- The code: `packages/features/src/transaction-form/`. `redirect-to-saved-transaction.ts` already finds the month and the page of a saved transaction; behaviour 3 needs the same answer, so there should be one place that knows it.
- PRD 005 has a story "The form of a transaction leads back to all months". When it is merged first, an ordinary save of a form opened from "All months" opens "All months" again, and behaviour 3 then means the same for "Done". Behaviours 4 to 6 speak of a form opened from a list of one month or from the dashboard.
- Trap: the page is found by reading the list page after page. Doing it after every "Save and add another" slows the next entry down; it is needed only for "Done".
- Trap: after a save the focus is in the empty amount, and the form checks a field when it is left. A press on "Done" would show the message of the amount, move the button under the pointer and lose the click. The save button avoids this with `handleSaveMouseDown` in `TransactionForm.tsx`.
- The operator of the e2e suite is read-only: a test that saves a transaction uses its own account (`apps/e2e/AGENTS.md`).
