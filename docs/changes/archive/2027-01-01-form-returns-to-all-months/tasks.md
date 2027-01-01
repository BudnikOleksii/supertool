# Tasks

Story: #507

The API and the messages need no change. Read `design.md` first. Every test is red before its code, except where a line says that it only guards what is there.

## Proof of each behaviour

Short names: `form` is `packages/features/src/transaction-form`, `redirect` is `form/api/redirect-to-saved-transaction/redirect-to-saved-transaction.test.ts`, `row` is `packages/features/src/transaction-delete/ui/TransactionRowActions.test.tsx`, `screen` is `packages/surfaces/src/transactions/ui/TransactionsScreen.test.tsx`, `e2e` is `apps/e2e/src/specs/transactions.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `redirect` (2.2); `form/api/create-{create,update}-transaction-action.test.ts` (2.4); `form/ui/TransactionForm.test.tsx` (new, copy, edit: 2.5); `row` and `screen` (3.1, 3.2); `e2e` (4.1, 4.3) |
| B2 | `redirect` (2.2); `e2e` (4.2) |
| B3 | `redirect` (2.3) |
| B4 | `form/model/parse-list-query.test.ts` (1.2); `packages/app-shell/src/page-loaders/load-transaction-edit-page.test.ts` (the transaction is gone: 1.3); `e2e` (4.2) |
| B5 | `redirect` (2.2); `e2e` (4.1 after an edit, 4.2 after "Cancel", 4.3 after an add) |
| B6 | `e2e` (4.2 "Cancel", 4.3 a save) |
| B7 | `form/ui/TransactionForm.test.tsx` ("rejects an edited transaction dated before January 2000 and keeps the values", "rejects a new transaction dated after December of next year") and `form/model/transaction-form-schema.test.ts`, which exist; `e2e` (4.4) |
| B8 | the existing cases of `redirect`, `parse-list-query.test.ts` (one month; `{}` is the address of the form opened from the dashboard), `row`, `screen` ("hands the place in the list to the form of a new transaction"), `packages/surfaces/src/dashboard/ui/DashboardScreen.test.tsx` (the link has no query); `e2e` "transactions: save inside a view of the list" and "adds a transaction and lands on its month" |

Acceptance criteria: A1 is the table. A2 is 4.1, A3 is 2.2 and 4.2, A4 is 4.3, A5 is 5.1, A6 is 6.2.

## 1. The place in the address

- [x] 1.1 `packages/entities/src/period/model/list-period.test.ts`: `buildPeriodQuery` without a period writes only `allMonths`, and nothing when the mode is off (`toStrictEqual`).
- [x] 1.2 `parse-list-period.ts` with its test, and `parse-list-query.test.ts`: `allMonths=true` is kept with the month, the page and the view; another value (`false`, `1`) is dropped; an invalid month is dropped and the mode is kept; the first value of a repeated parameter counts.
- [x] 1.3 `load-transaction-edit-page.test.ts` and `load-transaction-new-page.test.ts`: with `allMonths=true` in the address, `listQuery` holds it; a transaction that no longer exists redirects to this address, with the page. No code change is expected in the loaders.

## 2. The save

- [x] 2.1 The existing cases of `redirect` get `listPeriod` with the mode off and keep their expected addresses. Only the expected `limit` changes to 100, and with it the number of requests of "opens the first page when the filters hide the row". Use a month in `listPeriod` that differs from the month of the date, to show that one month still opens the month of the date.
- [x] 2.2 `redirect`, all months on, turned on from a month other than the one of the date. The fake `findAll` has to filter by the dates and sort, so that it answers like the API. Each case checks the whole address: the month from before, `allMonths=true`, the page, type, category, search and sort.
  - by date, in both directions: a row on page 1, the first and the last row of page 2, a row on page 3; a day with more than 100 rows that spans pages;
  - by date, the requests: the read of the day and one count, both with the filters, and never a request without dates;
  - by amount, in both directions: a row on page 2;
  - a row on the first and on the last day that the form accepts;
  - no month from before: the address has `allMonths=true` and no `period`.
- [x] 2.3 `redirect`, all months on, the first page of the same view: the type of the view is another one (no request); the category or the search hides the row (only its day is read, for both sorts); the read of the day fails; the count fails; the walk by amount fails.
- [x] 2.4 The tests of both actions: `listPeriod` reaches the redirect (one case each with all months on). `CreateTransactionInput` and `UpdateTransactionInput` get `listPeriod`.
- [x] 2.5 `TransactionForm.test.tsx`: a new, a copied and an edited transaction send `listPeriod` of the address to their action, with the mode on and off; "Cancel" links to all months with the page. The tests of the two form screens get the new field in the expected input.

## 3. The links

- [x] 3.1 `row`: replace "hands the forms the first page of the month while all months are shown". "Duplicate" and "Edit" now hold the month, `allMonths=true`, the page, the filters and the sort.
- [x] 3.2 `screen`: replace "hands the forms the first page of the month from before" the same way, for "New transaction" and "Duplicate", on a page after the first. Remove `formParams` from `TransactionsScreen`.

## 4. e2e (own accounts only) and the speed

- [x] 4.1 From March 2024 (`SAMPLE_PERIOD`) turn "All months" on, search a note of January (`addExpensesInTwoMonths`), edit the row to another note that still matches. The switch is on, the search field has the same text, and the only row has the new note. Turn the switch off: March 2024 is shown.
- [x] 4.2 50 rows in March and one in February, as in "transactions: delete in all months", page 2 with `type=income`. Edit the note of the only row: page 2, the switch on, the row with the new note. For each of "Edit", "Duplicate" and "Add transaction": open the form, reload it, "Cancel": page 2, the switch on, the same filter. In one of them turn the switch off: March 2024.
- [x] 4.3 From all months with a type and a sort, "Add transaction", reload the form, save an expense of January 2024: all months with the same type and sort, and the new row in it. Turn the switch off: March 2024, not January.
- [x] 4.4 Import rows of December 1999 and of the year after the next one. From all months edit each one: a save without a change of the date shows `DATE_ERROR_TEXT` under the date and stays on the form; with a corrected date, all months open with the row on its new date.
- [x] 4.5 Measure the save of the oldest transaction in all months, sorted by date and by amount, against the production build. Use the seeded history when the machine has it; else import a generated one of about 5,000 rows (two files, one import takes at most 3,000) into an own account and say so. Commit neither the data nor the script. Report the number of rows and both times for the pull request.
- [x] 4.6 Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts`. Nothing looks different, so no file in `apps/e2e/baselines/` changes.

## 5. Docs and archive

- [x] 5.1 `docs/architecture/target-architecture.md`, the row `transaction-form` of the slice table: a save leads to the page that holds the transaction, in the month of its date, or in all months when the form was opened from there.
- [x] 5.2 `packages/features/AGENTS.md`: the entry `transaction-form` (`parse-list-period`, where a save leads, how the page is found); in the entry `transactions-list`, the sentence that the links to the form never hold `allMonths` is no longer true. `packages/entities/AGENTS.md`: `buildPeriodQuery` without a month.
- [x] 5.3 Apply the delta to `docs/specs/transactions/spec.md`, then move this folder to `docs/changes/archive/<YYYY-MM-DD>-form-returns-to-all-months/`.

## 6. Gates

- [x] 6.1 While working, one package: `pnpm turbo run test --filter=@supertool/features --force` (the same for `entities`, `app-shell`, `surfaces`).
- [x] 6.2 `pnpm gates` is green in the last commit of the branch.
