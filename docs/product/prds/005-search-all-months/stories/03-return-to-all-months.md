# The form of a transaction leads back to all months

Depends on: 01-all-months-switch

## What

A person who found a transaction with the switch "All months" on often corrects it, and then the next one. Today a save opens the month of the saved transaction, so the person would have to turn the switch on again after every correction. With this story the form of a new, a copied and an edited transaction leads back to all months when it was opened from there.

## Behaviour

1. When the form was opened from a list with "All months" on, a save opens the list with "All months" on and with the same search, type, category and sorting. This holds for "Add transaction", "Duplicate" and "Edit".
2. The list opens on the page that holds the saved transaction.
3. When the filters or the search hide the saved transaction, or the list cannot be read after the save, the first page of the same view opens.
4. "Cancel" opens the list with "All months" on, with the same page, search, type, category and sorting. The same place opens when the transaction to edit no longer exists.
5. After a save or "Cancel", turning the switch off opens the month that the list had before it was turned on, not the month of the saved transaction.
6. A reload of the form does not change where a save and "Cancel" lead.
7. An edit of a transaction dated before January 2000 or after December of the next year is saved only after its date is corrected, with the existing message under the date. After the save, behaviour 1 applies.
8. When the form was opened from a list of one month or from the dashboard, a save and "Cancel" lead where they lead today.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers behaviour 7 or 8 counts.
2. An e2e test searches in all months, edits a found transaction of another month, and finds the same search with "All months" on and the changed row in it.
3. A test saves a transaction that stands on the second page of all months, and finds the second page.
4. A test saves a new transaction from all months, turns the switch off, and finds the month from before.
5. The slice table of `docs/architecture/target-architecture.md` says where a save of `transaction-form` leads.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The place after a delete: story `01-all-months-switch` has it.
- The form of a recurring transaction: it has its own list and does not change.
- A return to the dashboard after a save: not planned here.

## Notes

- Capability: `docs/specs/transactions/spec.md`, the requirements "After a save the user returns to the view of the list" and "The transaction form leads back to the same place in the list".
- No risky path is touched.
- The code: `redirect-to-saved-transaction.ts` and `parse-list-query.ts` in `packages/features/src/transaction-form/`, and the links of `TransactionRowActions.tsx` and `TransactionsScreen.tsx`. `parseListQuery` drops every parameter that it does not know.
- Trap: the save action receives the filters but not the month, because it takes the month from the date of the transaction. Behaviour 5 needs the month from before.
- Trap: the page of the saved transaction is found by reading page after page, 50 rows each. Over a long history that is many requests in a row. When the list is sorted by date, the date bounds of the API can narrow where to look. The speed was not measured; the pull request says how long a save of the oldest transaction of the seeded history takes.
