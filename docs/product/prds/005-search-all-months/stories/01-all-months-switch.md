# A switch widens the list of transactions to all months

## What

The list of transactions by date always shows one month, so a person who does not know the month of a payment cannot search for it. This story adds the switch "All months" next to the month. With it on, the list, its search, its filters, its deletes and its export cover every month. The address keeps the mode and the month from before.

## Behaviour

1. On the list by date, the switch "All months" ("Усі місяці" in Ukrainian) stands next to the month. It is off when the address does not ask for all months, so the menu opens the list on one month, as today.
2. When the user turns it on, the list shows the first page of the transactions of every month, with the same search, type, category and sorting. At most 50 rows stand on a page.
3. While it is on, the name of the month and the steps of the month and the year are not shown.
4. While it is on, a change of the search, the type, the category or the sorting, "Clear filters", and a step to another page keep it on.
5. When the user turns it off, the month from before opens on its first page, with the same search, type, category and sorting.
6. The address holds the mode and the month. A reload, a link and a change of the language show the same list, and turning the switch off after a reload opens the same month.
7. A change of the month, a filter or the search that is still loading is not lost when the user uses the switch.
8. A page after the last one leads to the last page of all months with the same filters.
9. After a delete of one or of several transactions, "All months" stays on with the same filters. The same page is shown, or the last one when that page no longer has rows.
10. The message of a bulk delete that deleted only a part goes away when the user uses the switch.
11. An export holds the transactions that the list finds in all months with its search, filters and sorting, up to the existing limit of 10,000 rows.
12. Transactions dated before January 2000 or after December of the next year are shown while the switch is on, and can be deleted.
13. While the switch is on, an empty list, a search without a match and a list that cannot be read have texts that do not speak of a month or a period. The buttons "Clear search" and "Clear filters" of the empty list keep the switch on.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers an unchanged part counts.
2. An e2e test finds a transaction by its note from another month than the one shown, with the switch and one search, and then returns to the first month with the switch.
3. A test opens the list from an address without a month, turns the switch on, and finds the shown month in the address.
4. A test deletes the only row of the last page over all months and finds the page before it, with the switch on.
5. A test shows that the request of the list and of the export has no start and no end date while the switch is on, and has both while it is off.
6. The switch has an accessible name, says whether it is on, works with the keyboard and keeps the focus after it is used.
7. On a phone 360 pixels wide, nothing in the header of the list is cut off and the page does not scroll sideways, in both languages.
8. Every new text is in `messages/en` and `messages/uk`.
9. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The date on every row when the list is sorted by amount: story `02-date-on-every-row`.
- The way back from the form: story `03-return-to-all-months`. Until then, a save opens the month of the saved transaction, and "Cancel" opens the month that the address kept.
- The button in an empty result of a month: story `04-search-in-all-months-button`.
- The view by category and the page of one category. They use the same month navigator and do not change.
- A search in the names of categories: not planned here.

## Notes

- Capabilities: `docs/specs/transactions/spec.md` and, for the export, `docs/specs/import-export/spec.md`.
- No risky path is touched, and the API needs no change: `dateFrom` and `dateTo` are optional for the list and for the export. Without them the API names the file by the date of the export.
- The month is required today in `TransactionsSearchParams`, `FetchTransactionsParams`, `findNearestTransactionPage`, the input of the single delete and the view of the bulk delete. An address with all months still has a month; it is only not used for the request.
- Trap: the address has no month when the list is opened from the menu (`resolveDefaultPeriod` finds it). Turning the switch on has to write the shown month into the address, or behaviour 5 fails.
- Trap: `buildTransactionsSuspenseKey` has to tell the two modes apart. It is also the key that removes the message of a bulk delete.
- Trap: `getEmptyState` builds the query of "Clear filters" from the month alone, so it would turn the switch off.
- Trap: `MonthNavigator` and `useFilterQuery` each keep their own optimistic state. Behaviour 7 covers a use of the switch right after a step of the month or a filter.
- The design system has no switch component. A button with `aria-pressed`, as in `TransactionForm.tsx`, is enough.
- For a test of behaviour 12: the form refuses such dates, but an import accepts them.
- The baselines `transactions-*` in `apps/e2e/baselines/` change, because the header gets the switch.
- T-115 in `docs/modernization/decisions.md` accepts that a transaction outside the bounds cannot be opened through its month. Say there that all months now show it.
