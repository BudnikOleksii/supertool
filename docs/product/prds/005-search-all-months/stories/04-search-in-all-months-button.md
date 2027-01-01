# A search without a match in the month offers to look in all months

Depends on: 01-all-months-switch

## What

When a search or a filter finds nothing in the shown month, the person learns only that nothing matches in this period. The payment may be in another month. This story adds the button "Search in all months" to that empty result, which turns on the switch "All months" and keeps what the person has typed and chosen.

## Behaviour

1. When the list shows one month and a search matches nothing, the empty result offers "Search in all months" ("Шукати в усіх місяцях" in Ukrainian) next to "Clear search".
2. When the list shows one month and a type or a category matches nothing, the empty result offers the same button next to "Clear filters".
3. The button opens the first page of the list with "All months" on and with the same search, type, category and sorting.
4. After that, turning the switch off opens the month in which the button was used.
5. A month without transactions, without a search and a filter, does not offer the button.
6. While "All months" is on, no empty result offers the button.
7. "Clear search" and "Clear filters" do what they do today.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers behaviour 7 counts.
2. An e2e test searches in a month for the note of a transaction of another month, uses the button, and finds the transaction with the search text still in the field.
3. A test uses the button with a type, a category, a search and a sorting set, and finds all four in the address.
4. The button works with the keyboard. On a phone 360 pixels wide both buttons are fully visible in both languages.
5. The new text is in `messages/en` and `messages/uk`.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The switch and the texts of an empty result over all months: story `01-all-months-switch`.
- The empty results of the view by category and of the page of one category: they do not change.

## Notes

- Capability: `docs/specs/transactions/spec.md`, the requirement "An empty list says why it is empty".
- No risky path is touched.
- The code: `get-empty-state.ts` and `TransactionEmptyState.tsx` in `packages/features/src/transactions-list/`. The address is built by `buildListQuery`, as for "Clear search".
