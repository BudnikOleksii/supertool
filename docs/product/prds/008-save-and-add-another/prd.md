# Record several transactions in a row

Concept: #492

## Problem

A person who records purchases by hand often has more than one to enter, for example the receipts of yesterday. Every save leaves the form. For the next receipt the person presses "Add transaction" again and, for a past day, sets the date again, because a new form starts with today.

This was read in the code and the specs. How often people enter several receipts at once was not measured.

## Goals

- A person records a pile of receipts of one day without leaving the form and without setting the date again.
- After each save the person sees what was saved, so a wrong date is noticed at once.
- When the pile is done, one press opens the list on the month of the last receipt.

## Non-goals

- The form that edits a transaction and the form of a recurring transaction: they stay as they are.
- A button that takes back a saved transaction. A wrong one is corrected or deleted in the list, as today.
- A date that is remembered from one opening of the form to the next: a purchase of today could then land on an old day.
- A list of everything that was saved since the form was opened. The owner chose the message about the last transaction only.
- A change of the API or the database.

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | Where does the exit from the form lead after something was saved? | After the first save the button "Cancel" is called "Done" and opens the month of the last saved transaction, with the same filters. | owner, comment 8275408647 |
| 2 | What does the message about the saved transaction show? | Only the last transaction: amount, currency, category and date. It stands at the start of the form. | owner, comment 8275408647 |
| 3 | Does a form opened by "Duplicate" have the second button? | Yes, and it works the same: the copy is saved, then type, currency and date stay, and amount, category and note are cleared. | owner, comment 8275408647 |

## Assumptions

These were announced in comment 8268642338. The owner accepted the recommendations of that comment and did not object to these points, but did not answer them one by one:

- After "Save and add another" the type, the currency and the date stay, the amount, the category and the note are empty, and the focus is on the amount.
- The date stays only in the open form. A new form and a reloaded page start with today.
- Enter and the button "Add transaction" work as today: they save and open the list.
- A failed save keeps every entered value. Both save buttons are disabled while a request runs.
- A screen reader announces the message. It stays visible until the next save.
- "Done" neither saves nor asks about values already entered for the next transaction, like "Cancel" today.

Nobody was asked about these details:

- "Until the next save" means until the person presses a save button or Enter again, also when that save then fails. Otherwise "Saved" would stand next to an error and could be read as if the failed transaction was saved.
- "Done" opens exactly the place that the ordinary save of the last saved transaction would open. Today this is its month. When PRD 005 (#489) is built and the form was opened from "All months", it is "All months", as the owner decided there for every save.
- The message writes the amount and the date in the format of the list, so the currency can be a sign, for example "₴", and the month can be short.
- The order of the buttons is "Cancel" or "Done", "Save and add another", "Add transaction". The main button stays the last one, where it is today.

## How it works

**The second button.** The form of a new transaction has the button "Save and add another" ("Зберегти й додати ще") next to "Add transaction". It is there too when the form was opened from the dashboard or by "Duplicate".

**After a save with it.** The form stays. Type, currency and date are as they were; amount, category and note are empty; the focus is on the amount. At the start of the form a message names the saved transaction, for example "Saved: UAH 250.00, Groceries, Dec 30, 2026". The next receipt of the same day needs only an amount, a category and, if wanted, a note. A receipt of another day needs a change of the date, and the message helps to notice that.

**The end of the pile.** There are two ways. The person saves the last receipt with "Add transaction" or Enter, and the list opens on its month, as today. Or the person presses "Done" ("Готово"), which replaces "Cancel" after the first save, because nothing is cancelled any more. It opens the list where the ordinary save of the last saved transaction would: on its month, with the filters from before, on the page that holds it.

**When something fails.** A wrong value, a refused save or a lost connection is handled as today: the form stays and keeps what was typed. What was saved before stays saved, and "Done" still leads to it.

**Existing data.** Nothing changes. Each transaction is created by the same request as today, and the amount stays a string.

## Architecture impact

None for the structure: no layer, slice, port or dependency is added, and the API does not change. The slice `transaction-form` gets a second result of its create action, which stays on the page instead of a redirect. Story `01-save-and-add-another` updates the line of this slice in the slice table of `docs/architecture/target-architecture.md`, because the line names only the redirect.

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-save-and-add-another` | A second button saves the transaction and keeps the form open for the next one, with the same date | none |
| `02-done-opens-the-saved-month` | After such a save "Cancel" becomes "Done" and opens the month of the last saved transaction | `01-save-and-add-another` |
