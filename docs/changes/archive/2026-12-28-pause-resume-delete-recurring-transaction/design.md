# Design

"Rule" is a recurring transaction, "filter" is the status filter of the page "Recurring".

## 1. One new slice fills a slot of the row

The new slice is `recurring-transaction-manage`, with one public component `ui/RecurringTransactionRowActions` (Pause or Resume, Delete, the dialog). `recurring-transactions-list` gets the slot `renderRowActions`, and `RecurringTransactionsScreen` fills it, as `TransactionsScreen` does with `transaction-delete`.

- The slot hands over what the row knows: `{ id, status, formattedAmount, formattedInterval }`. The interval is the text the row already shows, so its plural forms stay in one namespace. The filter, the page and the locale come from the closure of the screen or from `useLocale`.
- "Edit" stays in `RecurringTransactionCard`. It is a link with a test of its own, and moving it changes nothing for the user.
- Every component between the screen and the row is a server component, so a function slot works. `RecurringTransactionCard` has to stay one.

## 2. Where the list goes after a change

The API sorts by the next date and puts rules without one last. So a pause moves the rule to the end of the list, and with more than 50 rules to another page. The user would see the row vanish without a filter, against behaviour 2.

| After the action | Page that is shown, always with the same filter |
|---|---|
| Pause or resume, the filter still shows the rule | the page that holds the rule now, as after an edit in the form |
| Pause or resume, the filter hides the rule | the current page while it still has rows, otherwise the last one |
| Delete | the current page while it still has rows, otherwise the last one |
| The read of the list fails after the change | the current page; when it is out of range, the list itself corrects it |

"The filter shows the rule" is decided with the status in the answer of the API, not with the expected one: a pause can answer with a finished rule.

When the target is the current page, the action returns `{ status: 'success' }` after `revalidatePath`, as `bulk-delete` does, and does not redirect. A redirect to the same address would add an entry to the history and can move the scroll position away from the row. Only another page needs a redirect. An action that fails revalidates nothing, so the row stays as it was.

Both `/transactions/recurring` and `/transactions` are revalidated: each of the three requests can create a due transaction first.

## 3. The search for the page of a rule moves to the entity

`redirect-to-saved-recurring-transaction` of the form slice already looks for the page that holds a rule. A slice cannot import another one, so this search moves to `packages/entities/src/recurring-transaction/api/find-recurring-transaction-page.ts`. It returns `null` when no page holds the rule or a read fails; the form takes the first page then (no change of its behaviour), the row actions take the current one.

## 4. The message of a failed pause or resume

It is an `Alert` in the row, on a line of its own below the values and the buttons, so that it has the full width on a phone. The slot returns the buttons and the alert as siblings; the card wraps (`flex-wrap`), and the alert takes the whole line. It goes away when the user presses the button again. The messages of the delete are inside the dialog, as in `transaction-delete`.

`CONFLICT` gets its own text: the rule was finished in the meantime, for example by its last date.
