# Tasks

Story: #420

The list and the export already share the repository filter (`buildScopedConditions` with `buildSearchCondition`). Only the way to it is missing: the query DTO of the export has no `search`, the service copies its filters field by field, and the screen does not pass the search on.

Files that change:

- API: `transaction-filter-query.dto.ts`, `find-transactions-query.dto.ts`, `transactions.service.ts` in `apps/api/src/modules/transactions/`
- Generated: `packages/shared/core/src/api-contract/types.gen.ts`
- Frontend: `packages/surfaces/src/transactions/ui/TransactionsScreen.tsx`. `ExportFilterQuery` and the export action follow the generated type and need no change. `CategoryTransactionsScreen` has no search and stays as it is.
- Dead code: `packages/entities/src/category/model/category-hierarchy.ts`, `packages/app-shell/src/guards/resolve-read-failure.ts`, `apps/api/test/helpers/import-client.ts`, each with its tests or callers
- Tests, `AGENTS.md` files, DEBT-05 and the specs, named in the steps

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1, the API | `apps/api/test/integration/transaction-export-search.integration.spec.ts` (new, over HTTP) |
| B1, from the search in the address to the request | `apps/money-tracker/src/app/[locale]/transactions/transactions-page.test.tsx` (new) |
| B1, the screen passes the search on | `packages/surfaces/src/transactions/ui/TransactionsScreen.test.tsx` |
| B2 | the new integration spec (no search, an empty one, only spaces); the unchanged `transaction-export.integration.spec.ts`; `TransactionsScreen.test.tsx` (no `search` key in the query) |
| B3 | the new integration spec; `apps/api/test/integration/nul-character.integration.spec.ts` |

Acceptance criteria: A1 is the table. A2 is step 1.4 and the CI job `client-drift`. A3 is steps 3.1 and 3.2, A4 is 4.1 and 4.2, A5 is 4.3, A6 is 3.3, A7 is 5.2, A8 is 6.2.

## 1. The API

- [x] 1.1 Write `transaction-export-search.integration.spec.ts` with the helpers of `nul-character.integration.spec.ts` (one app, a new user for each test). Red first:
  - B1: transactions that differ in note, type, category and month. With a search in another letter case, together with `dateFrom`, `dateTo`, `type`, `categoryId` and a sort, the CSV and the JSON hold exactly the rows of `GET /transactions` with the same query, in the same order. At least one row fails the search only, and at least one fails each other filter only, so that no filter can be missing without a red test. Compare with literal expected notes too, not only with the list.
  - B1: `%` and `_` in the search are plain characters, and spaces around the search do not count.
  - B1: a search without a match gives a CSV with the header row only and an empty JSON list.
  - B2: without `search`, with `search=` and with a search of spaces, the export holds all rows of the other filters.
  - B3: a search of `TRANSACTION_SEARCH_MAX_LENGTH + 1` characters, one with `%00`, and the parameter given twice. For CSV and JSON the export answers 400 with `VALIDATION_ERROR` and the same `details.messages` as the list. A search of exactly the maximum length answers 200.
- [x] 1.2 In `nul-character.integration.spec.ts`, add the row `EXPORT_PATH`, `format=csv&`, `search` to the table of queries.
- [x] 1.3 Move `search` with all its decorators from `FindTransactionsQueryDto` to `TransactionFilterQueryDto`, which only the list and the export extend. So both have one rule. Pass `search: filters.search` in `exportTransactions` of the service. `find-transactions-query.dto.spec.ts` stays unchanged and green.
- [x] 1.4 `pnpm generate:client` (without a `.env`: `pnpm gates build --filter=@supertool/api`, then `pnpm --filter @supertool/adapter-backend-api generate:client`); commit the result. Expected diff: the optional `search` in the query of `TransactionsExportData`, and perhaps another position of `search` in `TransactionsFindAllData`. Nothing else.

## 2. The frontend

- [x] 2.1 `TransactionsScreen.test.tsx`, the cases of `exports %s`: "the filters of the view" expects `search: 'coffee'` too; "the whole month" gets `search: undefined` in its params and still expects no `search` key. Red first.
- [x] 2.2 New `transactions-page.test.tsx`: render the page with `searchParams` of `period`, `type`, `categoryId`, `sortBy`, `sortOrder` and `search` (with spaces around it), choose a format in the export menu, and read the request that reaches `fetch`: its path is `/api/v1/transactions/export`, and its query holds the format, the dates of the month, every filter and the trimmed search. One case for CSV and one for JSON. Stub `fetch` and the edges of Next.js as `failed-reads.test.tsx` does; the loader, the screen, the server action and the adapter are real. Red first.
- [x] 2.3 Pass `search` in `filters` of `ExportMenu` in `TransactionsScreen.tsx`, only when it is defined, like `type` and `categoryId`.

## 3. Dead code

Before each deletion, search the repository for a caller again. When there is one, keep the code and say so in the report.

- [x] 3.1 `category-hierarchy.ts`: delete `getDescendantIdSet` and `collectFreshChildren`, which only it uses, and the `describe('getDescendantIdSet')` with its two tests. `buildCategoryHierarchy` and its test stay. In `packages/entities/AGENTS.md`, remove "the descendants of a category" from the line of `category/`.
- [x] 3.2 Delete `resolve-read-failure.ts` and `resolve-read-failure.test.ts`, and the line about them in `packages/app-shell/AGENTS.md`. `toReadFailure` of `lib` and its tests stay. In `docs/modernization/decisions.md`, T-114, say that the wrapper was removed with #420.
- [x] 3.3 `import-client.ts`: remove the parameter `addedCategoryNameList` of `expectIngestAddsOnly`. No caller passes it. The helper still asserts that the preview names no category to create and that the categories of the account are the same before and after.

## 4. Weak tests

"Real messages" are the texts of `apps/money-tracker/messages/en/`, copied word for word into the test, because the files belong to the app. `TransactionFilters.test.tsx` is the example. The tests that exist keep their meaning; only the names they look for change.

- [x] 4.1 `TransactionPagination.test.tsx`: replace the mock of `next-intl` with `NextIntlClientProvider`. Add an assertion on `Page 2 of 3`, so that a wrong placeholder fails.
- [x] 4.2 `DashboardFilters.test.tsx`: the same. The labels are `From`, `To` and `Type`. Add an assertion on the options `All`, `Income` and `Expense`.
- [x] 4.3 `apps/e2e/src/specs/transactions.spec.ts`, "drops a deleted category when the month changes before the first drop has loaded": wait for a request to `ADDRESS_WITHOUT_CATEGORY` that has no header `next-router-prefetch`. The `page.route` handler lets a prefetch pass at once and holds only the other requests, so both use one predicate. The steps and the expectations of the test stay. Run the spec: `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts`.

## 5. Docs and archive

- [x] 5.1 Apply the deltas to `docs/specs/import-export/spec.md` and `docs/specs/transactions/spec.md`.
- [x] 5.2 `docs/modernization/tasks/DEBT-05-frontend-ux-edges.md`: items 29, 35, 37, 38 and 39 are `done in #420`, each with one line on what was done and where its test is. The status of the card stays.
- [x] 5.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-export-follows-list-text-search/`.

## 6. Gates

- [ ] 6.1 `pnpm turbo run test --filter=@supertool/api --filter=@supertool/surfaces --filter=@supertool/features --filter=@supertool/entities --filter=@supertool/app-shell --filter=@supertool/money-tracker --force`, run as `pnpm gates test --filter=…`, which sets the environment.
- [ ] 6.2 `pnpm gates` is green in the last commit of the branch. The PR body names the drift class of the generated client and the only tests that were deleted (3.1 and 3.2).
