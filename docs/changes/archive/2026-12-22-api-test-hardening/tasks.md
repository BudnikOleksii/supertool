# Tasks

Behaviour numbers are those of the issue. Read `design.md` first. Each test is marked **fails on `main`** or **regression guard**; a guard passes on `main`, so see it fail once with the named deliberate break, then undo the break. Never commit a break. Keep the list of breaks for the PR body (step 9.1).

Files that change:

- `apps/api/src/modules/transactions/transactions.service.ts` and `transactions.service.spec.ts`
- `apps/api/test/helpers/integration-app.ts`, `integration-app.spec.ts` (new), `raw-http-client.ts` (new), `raw-http-client.spec.ts` (new)
- `apps/api/test/integration/build-output.integration.spec.ts` (new), `transactions-bulk-delete.integration.spec.ts` (new), `transactions.integration.spec.ts`, `analytics.integration.spec.ts`, `security-middleware.integration.spec.ts`
- `docs/ai/knowledge/testing.md`, `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`, and this folder

## 1. Empty-list guard (behaviour 1)

- [x] 1.1 Unit test in `transactions.service.spec.ts`: `bulkDelete('user-id', [])` returns `{ deletedCount: 0, failedList: [] }`; `deleteManyScoped` and `invalidateUser` are not called. **Fails on `main`**: both are called.
- [x] 1.2 Add the early return at the top of `bulkDelete`. No new `@supertool/shared` import in this file (the `lint:arch` limit is full).

## 2. `stopIntegrationApp` (behaviour 6)

New `test/helpers/integration-app.spec.ts` with partial doubles for the app, the pools and the container; no Docker.

- [x] 2.1 `app.close()` rejects: every pool is ended, the container is stopped, and the promise rejects with the error of the app. **Fails on `main`**: neither the pools nor the container are reached.
- [x] 2.2 The first of two pools rejects: the second is ended, the container is stopped, and the promise rejects with the error of the pool. **Fails on `main`**: the container is not stopped.
- [x] 2.3 The app, a pool and the container all reject: the error of the app surfaces. Regression guard for the order of design §2.
- [x] 2.4 Nothing rejects: the promise resolves, and the calls happen in the order app, pools, container. Regression guard.
- [x] 2.5 Implement design §2.
- [x] 2.6 Deliberate break for the PR body: put the old body of `stopIntegrationApp` back and see 2.1 and 2.2 fail.

## 3. Built migrations (behaviour 4)

- [x] 3.1 New `test/integration/build-output.integration.spec.ts`. `beforeAll` builds as in design §1, with `BOOT_TIMEOUT_MS`; `afterAll` removes the temporary directory. No container.
- [x] 3.2 Test: the sorted list of `*.sql` files in `<outDir>/database/migrations` equals the list in `MIGRATIONS_FOLDER`, and the source list is not empty. Regression guard.
- [x] 3.3 Test: `<outDir>/database/migrations/meta/_journal.json` exists and its content equals the source file. Regression guard.
- [x] 3.4 Test: `<outDir>/main.js` exists, because `main.ts` resolves the migrations folder relative to itself. Regression guard.
- [x] 3.5 Deliberate breaks in `nest-cli.json`, one at a time: change the SQL glob to `database/migration/**/*.sql` (3.2 fails), then the meta glob to `database/migrations/metadata/*.json` (3.3 fails). Restore the file.
- [x] 3.6 Check that the spec passes when `apps/api/dist` is absent and that it leaves neither `dist` nor a directory in `node_modules/.tmp` behind.

## 4. Transactions repository (behaviours 2 and 5)

In `transactions.integration.spec.ts`.

- [x] 4.1 Isolation test "never returns another user rows for the operator": also assert that the operator's `total` equals `countWindowRows(window)`. `total` is not cut by the limit, so a leaked row always shows. Regression guard. Deliberate break: remove the `userId` condition from `buildScopedConditions` and set the `limit` of the operator's query in this test to `SMALL_LIMIT`; the old id assertion passes and the new one fails.
- [x] 4.2 In a `describe` of its own next to the search one (the `max-statements` limit), a fixture for a user of its own: a parent category, its child and a category outside the subtree, all of type `expense`. Rows inside `SEARCH_WINDOW`: a note with the search text in the parent, in the child and in the outside category, and a note without it in the child. Insert through Drizzle, as `insertDeepCategoryChain` does.
- [x] 4.3 Test, search × subtree: the search text with the parent's id returns exactly the matching parent row and the matching child row, with `total` 2. Regression guard. Deliberate breaks: replace `getCategorySubtreeIds` by `[query.categoryId]` (the child match disappears); drop the category condition (the outside row appears).
- [x] 4.4 Test, search × sort: three matching rows with the amounts `9.00`, `10.00` and `100.00` and one row with a different note and the amount `50.00`, on dates that give a different order by default; `sortBy: 'amount'`, `sortOrder: 'asc'` returns exactly the three ids in numeric order. Regression guard. Deliberate break: ignore `sortBy` in `buildOrderBy`.

## 5. Trend empty states (behaviour 3)

In `analytics.integration.spec.ts`, through `AnalyticsService.getMonthlyTrend`. Give `insertUser` a second parameter `defaultCurrency: string | null = SEED_CURRENCY`, as `analytics-by-category.integration.spec.ts` has.

- [x] 5.1 Test: a user whose `defaultCurrency` is null, with a transaction inside the window, gets `{ trend: [], currency: NO_CURRENCY }`. Regression guard. Deliberate break: fall back to `'UAH'` instead of `null` in the service.
- [x] 5.2 Test: a user with `SEED_CURRENCY` and no transaction in a three-month window, but with one the day before it, gets exactly three rows in ascending order, each `income: '0.00'` and `expense: '0.00'`, and `currency: SEED_CURRENCY`. Regression guard. Deliberate break: make the join of the trend SQL an `INNER JOIN`.

## 6. Bulk-delete cap over HTTP (behaviour 7)

New `test/integration/transactions-bulk-delete.integration.spec.ts`, from the skeleton in `docs/ai/knowledge/testing.md`. Each test registers its own user and inserts `MAX_BULK_DELETE_IDS + 1` transactions of that user in one statement.

- [x] 6.1 Test: `POST /api/v1/transactions/bulk-delete` with all 101 real ids answers `HTTP_STATUS_CODE.BadRequest` with `ErrorCode.ValidationError`, an entry of `details.messages` contains `idList`, and the user still has 101 rows. Regression guard. Deliberate break: remove `@ArrayMaxSize` from the DTO.
- [x] 6.2 Test: the first 100 of those ids answer `HTTP_STATUS_CODE.Ok` with `{ deletedCount: 100, failedList: [] }`, and exactly the one row that was not sent is left. Regression guard. Deliberate break: `@ArrayMaxSize(MAX_BULK_DELETE_IDS - 1)`.

## 7. Security middleware (behaviour 8)

- [x] 7.1 New `test/helpers/raw-http-client.spec.ts` with a local `node:http` server and a short deadline: `rawGet` rejects when the server never answers, and when it sends headers and a first chunk and then stalls. It also rejects when the server drops the connection after the first chunk, and it resolves with status, headers and body for a normal answer. Close the server with `closeAllConnections()`. The two rejection tests **fail** with the `rawGet` of `main` (moved unchanged): it never settles.
- [x] 7.2 Create `test/helpers/raw-http-client.ts` (design §3) and use it in `security-middleware.integration.spec.ts` instead of the local `rawGet`.
- [x] 7.3 Below-threshold test: the raw body, parsed as JSON without decompression, equals `{ status: 'ok', database: 'up' }`. Regression guard.
- [x] 7.4 No-`Accept-Encoding` test: the raw body is longer than `COMPRESSION_THRESHOLD_BYTES` and, parsed as JSON without decompression, has `seededTransactionCount` rows. Regression guard. Deliberate break for 7.3 and 7.4: in the test, pass the body through `gzipSync` before the parse; it must throw.
- [x] 7.5 HSTS: replace `toContain('max-age=')` by a match on a `max-age` greater than zero (`/max-age=[1-9]\d*/u`). Regression guard. Deliberate break: `strictTransportSecurity: { maxAge: 0 }` in the helmet options.
- [x] 7.6 Test: the CSV export of the seeded window with `Accept-Encoding: gzip` has `content-encoding: gzip` and `content-disposition: attachment; filename="transactions-2025-02-01_2025-02-28.csv"`, has no truncation header, and the decompressed body has the header line and `seededTransactionCount` records. Regression guard. Deliberate break: remove the `Content-Disposition` line from the controller.
- [x] 7.7 Test: for a user of its own with `MAX_EXPORT_ROWS + 1` rows (one `generate_series` insert, design §4), the same request has `content-encoding: gzip`, the `EXPORT_TRUNCATED_HEADER` header equal to `'true'` (Node lower-cases header names), and `MAX_EXPORT_ROWS` records. Regression guard. Deliberate break: remove the truncation `setHeader`.

## 8. Docs and archive

- [x] 8.1 `docs/ai/knowledge/testing.md`: add `raw-http-client.ts` to the helper table; say that `stopIntegrationApp` always stops the container and rethrows the first error; say that `build-output.integration.spec.ts` builds the API into a temporary directory and needs no Docker.
- [x] 8.2 DEBT-04 card: the verdicts of rows 4, 7f, 8, 9, 10, 11, 12 and 13 say what was done, in the style of row 5 ("done in #149: …"). Row 12 keeps the note that the re-selection part was dropped (T-68). Leave the card's `status` alone: items 17 and 18 are open.
- [x] 8.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-test-hardening/` and add one `../` to the two `../../modernization/` links in `proposal.md`. There is no delta to apply.

## 9. PR body notes

- [x] 9.1 For each new or changed test of behaviours 2–8: "fails on `main`" or "regression guard", with the deliberate break it was seen to fail with. Behaviours 4 (step 3.5) and 6 (step 2.6) are required by the story.
- [x] 9.2 Drift class `no-op`, after `pnpm --filter @supertool/api build` and `pnpm --filter @supertool/shared generate:client` leave `packages/shared/src/generated/` without a diff.
- [x] 9.3 `Knowledge delta:` names `docs/ai/knowledge/testing.md`.

## 10. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 10.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 10.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch` (with `architecture-limits.json` unchanged)
- [x] 10.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 10.4 `pnpm afk:specs check`
- [x] 10.5 `git diff main --stat -- apps packages` lists only the files named at the top; no deliberate break is left.
