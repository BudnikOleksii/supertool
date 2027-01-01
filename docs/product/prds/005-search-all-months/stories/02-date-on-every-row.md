# Over all months a list sorted by amount shows the date of every row

Depends on: 01-all-months-switch

## What

A list sorted by amount shows no dates, because the month above it says roughly when a payment was made. With the switch "All months" on, no month is shown, so a person finds the payment but not its date. This story puts the date on every row of that list.

## Behaviour

1. While "All months" is on and the list is sorted by amount, in either direction, every row shows the date of its transaction with the day, the month and the year.
2. The date has the format of the dates above the groups of the list sorted by date, in the language of the user: for example "Dec 31, 2024" in English.
3. While "All months" is on and the list is sorted by date, the dates stand above their groups as today, and the rows do not repeat them.
4. While the list shows one month, nothing changes: sorted by amount, the rows have no dates.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers behaviour 3 or 4 counts.
2. A test shows two transactions of different years, sorted by amount over all months, and finds the right date with its year inside each row.
3. A test checks the date of a row in Ukrainian.
4. On a phone 360 pixels wide, the date is fully visible and does not cover the amount, the category, the note or the actions of the row. The pull request shows a screenshot.
5. No visual baseline changes.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The list of one month sorted by amount, and the page of one category: they stay as they are.
- The switch itself: story `01-all-months-switch`.

## Notes

- Capability: `docs/specs/transactions/spec.md`. The scenario "Sorted by amount" says that the rows stand without dates; it stays true for one month.
- No risky path is touched.
- The rows are `TransactionCard.tsx` in `packages/features/src/transactions-list/ui/transaction-list-server/`. It already formats the date with `formatTransactionDate` for the dialog of a delete.
