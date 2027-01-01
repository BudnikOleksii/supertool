# Tasks

Story: #505

The API needs no change. Read `design.md` first. All tests are red before their code.

## Proof of each behaviour

Short names: `features` is `packages/features/src`, `surfaces` is `packages/surfaces/src/transactions/ui`, `e2e` is `apps/e2e/src/specs/transactions.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `features/period-select/ui/ListPeriodControl.test.tsx` (name, off by default); `surfaces/TransactionsScreen.test.tsx`; `e2e` (from all months to the menu link, both languages in the 360 px test) |
| B2 | `ListPeriodControl.test.tsx` (the address); `features/transactions-list/ui/TransactionListServer.test.tsx` (no dates, limit 50); `e2e` |
| B3 | `ListPeriodControl.test.tsx` |
| B4 | `features/transactions-list/ui/TransactionFilters.test.tsx`, `TransactionPagination.test.tsx` |
| B5 | `ListPeriodControl.test.tsx`; `e2e` |
| B6 | `features/transactions-list/model/parse-transactions-search-params.test.ts`; `e2e` (reload, language, then off) |
| B7 | `surfaces/TransactionsScreen.test.tsx` (the real controls under one provider) |
| B8 | `TransactionListServer.test.tsx` |
| B9 | `features/transaction-delete/api/create-delete-transaction-action.test.ts`, `features/bulk-delete/api/create-bulk-delete-transactions-action.test.ts`, `features/bulk-delete/ui/BulkDeleteProvider.test.tsx`; `e2e` |
| B10 | `surfaces/TransactionsScreen.test.tsx` ("goes away with another %s") |
| B11 | `surfaces/TransactionsScreen.test.tsx`, `apps/money-tracker/src/app/[locale]/transactions/transactions-page.test.tsx`; `e2e` (the file, 6.4); the limit is unchanged and has its tests |
| B12 | `e2e` (two imported rows) |
| B13 | `features/transactions-list/ui/transaction-list-server/TransactionEmptyState.test.tsx`, `TransactionError.test.tsx` |

Acceptance criteria: A1 is the table. A2 is 6.1, A3 is 6.2, A4 is 6.3, A5 is 3.1, 4.3 and 4.5, A6 is 2.3 and 6.5, A7 is 6.6, A8 is 2.3 and 3.3 with the CI job `i18n-parity`, A9 is 8.2.

## 1. The model (`packages/entities`)

- [ ] 1.1 `period/model`: `ALL_MONTHS_SEARCH_PARAM`, `getListDateRange`, `buildPeriodQuery`, with tests: on, off, and no key with `undefined`.
- [ ] 1.2 `transaction/api/fetch-transactions.ts`: `dateFrom` and `dateTo` are optional. Test: without them `findAll` gets a query without these keys (`toStrictEqual`). `find-nearest-transaction-page.ts`: the same, with a test that counts over all months with the filters.

## 2. The switch

- [ ] 2.1 `packages/shared/lib/src/i18n-navigation/`: `LatestQueryProvider` and `useLatestQuery`, with a test in which the address is still loading (see `LoadingPage` in `MonthNavigator.test.tsx`): a second `replaceQuery` sees the first change; after the load, the value is the loaded address.
- [ ] 2.2 Move `TransactionFilters` and `MonthNavigator` to it, and mount the provider in `TransactionsScreen`, `TransactionsByCategoryScreen` and `CategoryTransactionsScreen`. The existing tests keep their meaning and only get the provider. New test: a month step keeps a filter that still loads.
- [ ] 2.3 `features/period-select/ui/ListPeriodControl.tsx` with the key `allMonths` in `period-select.json`: "All months" / "Усі місяці". Tests, each with the whole resulting query:
  - on: `allMonths=true`, the month kept, no `page`, filters and sort kept; the month is written when the address has none, and replaces one outside the bounds;
  - off: no `allMonths`, no `page`, the month and filters kept;
  - while it is on there is no month name and no step button;
  - the name, `aria-pressed` in both states, and the same focused element after a click.

## 3. The list (`features/transactions-list`)

- [ ] 3.1 `isAllMonths` in `parseTransactionsSearchParams` (only `true` is on; the first value of a repeated one counts), `buildListQuery`, `buildTransactionsSuspenseKey` and `TransactionListServer`. Trap: `isAllMonths` must not reach `fetchTransactions`, or the `view` of an action, through a rest spread. Tests: the request without dates while on and with both while off; the redirect from a page after the last one keeps the mode, the month and the filters.
- [ ] 3.2 `getEmptyState`: "Clear filters" and "Clear search" keep the mode and the month. Today "Clear filters" drops the sort order; leave that.
- [ ] 3.3 Texts while the switch is on, in `transactions-list.json` of both locales. `noMatches` speaks of no month and is used as it is; so are the titles of the search and the error. `TransactionError` gets the mode as a prop. Tests with the real texts:
  - empty: "No transactions yet" / "Ще немає транзакцій"; "Once you add transactions, they will show up here." / "Коли ви додасте транзакції, вони з’являться тут."
  - search: "None of your notes match your search. Try a different term or clear the search." / "Жодна нотатка не відповідає запиту. Спробуйте інший запит або очистіть пошук."
  - error: "Something went wrong while loading your transactions. Please try again." / "Під час завантаження транзакцій сталася помилка. Спробуйте ще раз."
- [ ] 3.4 `TransactionFilters.test.tsx` and `TransactionPagination.test.tsx`: each of the search, type, category, sort field, sort order, "Clear filters" and a page step keeps `allMonths=true` and the month.

## 4. Deletes, export and the screen

- [ ] 4.1 Single delete: `isAllMonths` in the input of the action. The nearest page is counted without dates, and the redirect keeps the mode, the month and the filters. Cases: the page still has rows; the last page is empty.
- [ ] 4.2 Bulk delete: `isAllMonths` in the `byDate` view only. The same two cases; `BulkDeleteProvider.test.tsx` shows that the step to the page before keeps `allMonths=true`.
- [ ] 4.3 `TransactionsScreen`: use `ListPeriodControl`, pass the mode to the deletes, and no date keys to `ExportMenu` while it is on (`toStrictEqual`). The existing export cases cover both dates while it is off.
- [ ] 4.4 Behaviour 7 in `TransactionsScreen.test.tsx`, with an address that is still loading: a month step, a type and a sent search, each followed by the switch; the last address has both changes. Also: a typed search whose pause is not over is sent after the switch and keeps the mode. Add the row "switch" to "goes away with another %s".
- [ ] 4.5 `transactions-page.test.tsx`: with `allMonths=true` in the address, the requests of the list and of the export have no `dateFrom` and no `dateTo`, and have every filter.
- [ ] 4.6 The links to the form ("Add transaction", "Duplicate", "Edit") while it is on: the month and the filters, no `allMonths`, no `page`. Tests in `TransactionsScreen.test.tsx` and `TransactionRowActions.test.tsx`.

## 5. The look

- [ ] 5.1 The switch stands beside the month, and on a narrow screen it may go to its own line. At 360 px the navigator and the switch do not fit on one line, so the control wraps. Also look at 768 px and 1024 px: there the header is one row with the sidebar beside it, and the controls have to wrap too.
- [ ] 5.2 The pressed state is easy to tell from the other one in both themes. Follow the variants in `TransactionForm.tsx`.

## 6. e2e (`transactions.spec.ts`, own accounts only)

- [ ] 6.1 Two transactions with notes in different months. From the first month: switch on, search the note of the other month, one row is found; clear the search, switch off, and the first month with its rows is back.
- [ ] 6.2 Open `/transactions`, turn the switch on: the address has `period=2024-03` and `allMonths=true`. Reload, change the language to Ukrainian, turn it off: the month is March 2024. In all months, the menu link opens one month with the switch off.
- [ ] 6.3 51 transactions in two months, page 2 of all months with one row: delete it, and page 1 is shown with the switch on and 50 rows. The same with the bulk delete.
- [ ] 6.4 Import one row of December 1999 and one of the year after the next: no month shows them, all months do; delete both, each with its own button. In the same test or another one, export all months as JSON with a search and compare the rows with the list.
- [ ] 6.5 With the keyboard alone: reach the switch with Tab, turn it on with Space and off with Enter; it keeps the focus each time, after the new list has loaded.
- [ ] 6.6 360 px wide, in both languages, switch off and on: the title, the navigator, the switch, the export and the link are inside the viewport and have no side overflow (`support/element-box.ts`), and the document does not scroll sideways. Use a month with a long name in Ukrainian.
- [ ] 6.7 Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts`. Then update the baselines `transactions-{light,dark}--{desktop,mobile}.png` as `apps/e2e/AGENTS.md` says, and look at each. `transactions-by-category-*` must not change.

## 7. Docs and archive

- [ ] 7.1 T-115 in `docs/modernization/decisions.md`: all months now show a transaction outside the bounds, and it can be deleted there (#505).
- [ ] 7.2 `AGENTS.md` of `packages/shared/lib` (the provider), `packages/entities` (the helpers, the param), `packages/features` (`period-select`, `transactions-list`, the links to the form) and `packages/surfaces` (the provider on the three screens). In `docs/architecture/target-architecture.md`, the rows of `period` and `period-select` in the slice tables.
- [ ] 7.3 Apply the deltas to `docs/specs/transactions/spec.md` and `docs/specs/import-export/spec.md`, then move this folder to `docs/changes/archive/<YYYY-MM-DD>-all-months-switch-transactions/`.

## 8. Gates

- [ ] 8.1 While working, one package: `pnpm turbo run test --filter=@supertool/features --force` (the same for `entities`, `lib`, `surfaces`, `money-tracker`).
- [ ] 8.2 `pnpm gates` is green in the last commit of the branch.
