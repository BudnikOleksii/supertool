# Design

"Rule" is a recurring transaction.

## 1. The shape of the slice

| Decision | Answer |
|---|---|
| Slice | `packages/features/src/recurring-transactions-list/`, segments `ui`, `api`, `model`; capability `recurring-transactions` |
| Reader | `api/fetch-recurring-transactions`, in the slice, because it has one consumer |
| Actions | none |
| Slots | exposes `renderPagination`; the slots of a row come with story 08 |
| State | the status and the page are in the URL |
| Messages | `recurringTransactionsList` (`recurring-transactions-list.json`) and `recurringTransactionsSurface` (`recurring-transactions-surface.json`) |
| Surface | a new one, `packages/surfaces/src/recurring-transactions/`, because the form of story 07 belongs to it too. It is not part of `transactions`, which serves another capability |

`BackendApi` gets the member `recurringTransactions` with `findAll` only. The other methods come with the stories that call them.

## 2. What the two lists share

- **Pagination.** The surface fills `renderPagination` with `TransactionPagination` of `transactions-list`, as `CategoryTransactionsScreen` does. That component changes only `page` in the current address, and its texts name no transactions. The skeleton of the list is `TransactionListSkeleton`, which the surface places too.
- **Already in `entities`.** `parsePageParam`, `PAGE_SEARCH_PARAM`, `TRANSACTION_TYPE` and `formatTransactionDate` (`transaction`), `getCategoryLabel` (`category`). A feature may use both.
- **Not shared.** The row, the filter and the empty state differ. The filter needs no `useFilterQuery`: the status is the only filter, so the new address follows from the chosen value alone.

## 3. Rules for the e2e suite

No screen creates a rule before story 07, a spec may neither call the API nor write to the database, and the text of a phone row needs a browser test. So the setup of the suite, which already truncates and seeds the database, inserts rules of the operator after the seed. The operator is read-only, so the specs can rely on them.

They are also the proof of the plural forms of the interval: the first page has each unit with each critical step, because no unit test can read the messages of the app with `next-intl`.

The rules must create no transactions, or the baselines of the operator change. The active ones start in 2099, one is paused, and one is finished with `last_created_date` equal to `last_date`.

Rejected: rules in the seed of the API. It would change the data of every local installation for the sake of a test.
