# Tasks

Story: #227

Files that change:

- `apps/api/src/modules/analytics/analytics.repository.ts`
- `apps/api/test/integration/analytics-cache.integration.spec.ts`
- `docs/specs/dashboard/spec.md`, `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`, `docs/modernization/workstreams/ws4-sdd.md`, and this folder

Scenario names refer to `specs/dashboard/spec.md`. Write the tests of section 1 first and run them against the unchanged code: each is marked **fails on `main`** or **regression guard**. The guard is seen to fail once, after the implementation, with the named deliberate break; then undo the break and never commit it. Keep the results for the PR body. The existing tests keep their assertions.

## 1. Integration tests over HTTP

Add them to the `describe` "trend window" of `analytics-cache.integration.spec.ts`, which already boots the app and has `registerCurrencyUser` and `TrendBody`. `createTransaction` always writes an expense on `IN_WINDOW_DATE`: give it an optional `type` and `date` with these two values as defaults, so its present callers do not change. An income needs a category of the type `income`. Every test compares the whole `trend` list with exact strings, so an amount that is not a string fails it.

- [x] 1.1 Test, scenario "A dateTo inside a month": an income and an expense on each of 2040-02-10, 2040-02-15 and 2040-02-20, with the amounts of the scenario. **Fails on `main`**: February also counts the 20th.
- [x] 1.2 Test, scenario "The last month has only later transactions": the month is in the list with `0.00` twice. **Fails on `main`**: it has the amounts of the 20th.
- [x] 1.3 Test, scenario "A window that ends on the last day of a month". **Regression guard**; break: `<` instead of `<=` in 2.1.

## 2. Query

- [x] 2.1 In `getMonthlyTrend`, add `AND t.date <= ${query.dateTo}` to the `ON` condition of the `LEFT JOIN`. Not to a `WHERE`: that would drop a month whose transactions are all after `dateTo`. Nothing else in the query changes, so the amounts keep the `moneyCast()` to text.
- [x] 2.2 `pnpm --filter @supertool/api exec vitest run test/integration/analytics-cache.integration.spec.ts` and the same for `test/integration/analytics.integration.spec.ts` are green (they need Docker).

## 3. Docs and archive

- [x] 3.1 `DEBT-04`, row 18: the verdict becomes "done in #227: …", with one clause on what changed, as in row 20.
- [x] 3.2 `ws4-sdd.md`, backlog row 17: add `**Done:** #227.`, as in row 16.
- [x] 3.3 Apply the delta: add the requirement to `docs/specs/dashboard/spec.md`, after "The monthly trend starts on the first day of a month".
- [x] 3.4 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-trend-counts-nothing-after-dateto/`.

## 4. Gates and PR body

- [x] 4.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets its environment.
- [x] 4.2 `git diff origin/main --stat` lists only the files named at the top: no DTO, no controller, nothing under `packages/`. The contract is built from the DTOs and controllers, so the drift class is `no-op`; the CI job `client-drift` confirms it.
- [x] 4.3 `pnpm gates` is green on the last commit of the branch. Keep its last line for the PR body.
- [x] 4.4 PR body notes: each test with its mark, and for the guard the break and the failure it gave; the drift class `no-op`; the last line of 4.3; a true `Knowledge delta:` line.
