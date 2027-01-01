# Design

## The way of the mode through the form

The address of the form keeps the place in the list: `period`, `allMonths=true`, `page`, the filters and the sort. So a reload changes nothing, and "Cancel" opens this place.

- `TransactionsScreen` and `TransactionRowActions` build the links from the real mode and page. Their special cases for all months go away.
- A new pure function `parseListPeriod(searchParams)` in `packages/features/src/transaction-form/model/` answers `{ isAllMonths, period? }`. The period is there only when `checkIsSelectablePeriod` accepts it. `parseListQuery` uses it.
- `useTransactionForm` gets `listQuery`, which `TransactionForm` already has, and sends `listPeriod: parseListPeriod(listQuery)` with `values` and `view` to both actions. So the loaders, the pages and the form screens keep their props.
- `buildPeriodQuery` in `packages/entities/src/period/model/list-period.ts` accepts a missing period and then writes none. This is for an address typed by hand, `/transactions/new?allMonths=true`: the list then finds the month itself, as it does today.

After a save, the address holds the month from before (`listPeriod.period`) when the mode is on, and the month of the date when it is off.

## The page of the saved transaction in all months

Today the action reads page after page until it finds the row. Over all months this can be a read of the whole history, also when a filter hides the row. So the search goes in steps:

1. The type of the view is another one: the first page, without a request (as today).
2. Read only the day of the transaction (`dateFrom` and `dateTo` are its date) with the filters and the sort of the view. The row is not there: the filters hide it, so the first page opens after one day was read. The row is there: its index in the day is known.
3. Sorted by date: count the rows that stand before the day, with one request of `limit: 1` and `meta.total`. Newest first, these are the rows from the next day on (`dateFrom`); oldest first, the rows up to the day before (`dateTo`). `addCalendarDays` of `@supertool/core` gives both days. The position is this count plus the index in the day. The API sorts one date by `id` in both directions, and the read of the day has the same order.
4. Sorted by amount: the API has no bound for an amount, so the action reads from the first page on until it finds the row.

The page to open is `Math.floor(position / DEFAULT_PAGE_SIZE) + 1`. A failed read in any step opens the first page.

One private helper finds the position of a row in a list (range, view) and is used for the day, for the walk by amount and for one month. It reads `MAX_PAGE_SIZE` (100) rows per request, which halves the requests; the page that opens still counts 50 rows. For one month the result is the same as today.

Rejected: an endpoint that answers with the position (an API change for a case that was never measured); a binary search over the pages by amount (it must compare money strings and handle equal amounts). If the measurement in `tasks.md` 4.5 shows a slow save when sorted by amount, the pull request says so; it is a follow-up, not a part of this story.
