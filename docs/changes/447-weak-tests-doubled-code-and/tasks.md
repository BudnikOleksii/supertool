# Tasks

Story: #447

No behaviour change

## Proof of each behaviour

| Item | Proof |
|---|---|
| B1 | the existing suites, unchanged in what they assert: `apps/api/src/modules/transaction-categories/transaction-categories.repository.spec.ts`, `apps/api/test/integration/delete-category-race.integration.spec.ts`, `apps/api/src/shared/filters/global-exception.filter.spec.ts`, `apps/api/src/modules/transactions/transactions-import.service.spec.ts`, `packages/features/src/transaction-form/ui/TransactionForm.test.tsx` |
| A1 | `apps/e2e/src/specs/export.spec.ts`, one run of the spec |
| A2 | `packages/features/src/bulk-delete/ui/BulkDeleteProvider.test.tsx` and `packages/features/src/recurring-transaction-manage/ui/RecurringTransactionRowActions.test.tsx` with the shared class |
| A3 | the new `apps/api/src/shared/type-guards/check-is-record.spec.ts`, and `grep -rn "const checkIsRecord" apps/api` with one hit |
| A4 | `pnpm --filter @supertool/features type-check`, seen failing in a scratch worktree for each of the two defects of step 4 |
| A5 | `pnpm --filter @supertool/api type-check`: the public signature has one parameter; the five runs stay proved by `transaction-categories.repository.spec.ts` |
| A6, A7 | read in the documents; no test |
| A8 | read in the diff of the test files |

## Steps

- [ ] 1. `apps/e2e/src/specs/export.spec.ts`, "keeps the list while the connection is lost, and then exports": before `allTextContents()`, which does not wait, expect the first `listitem` of `main` to be visible. The list of the month arrives in one piece and its skeleton has no list item, so the first row stands for all of them. Keep every other assertion.
- [ ] 2. `ErrorCatcher` (`design.md`, decision 1): move it to `packages/port-fakes/src/ErrorCatcher.tsx`, unchanged. Give `packages/port-fakes/package.json` `react` as a peer and a dev dependency and `@types/react` as a dev dependency (`catalog:`), and update the lockfile with `pnpm install`. Import it in the two test files and delete both `ui/test-support/ErrorCatcher.tsx`.
- [ ] 3. `checkIsRecord`: write `apps/api/src/shared/type-guards/check-is-record.spec.ts` first (true for an object; false for `null`, an array and a text), then move the function from `shared/transaction-import/` next to it. Import it in `app/logger-options.ts`, `shared/filters/global-exception.filter.ts`, `shared/transaction-import/parse-import-rows.ts`, `modules/transactions/transactions-import.service.ts`, `modules/transactions/transactions-import.service.spec.ts` and `shared/dtos/dto-openapi-drift.spec.ts`, and delete the three local copies. The copies of the two specs accept an array too; no value there is one, so the stricter check changes no result.
- [ ] 4. `packages/features/src/transaction-form/`: export from `ui/transaction-form/use-transaction-form.ts` the type of the names in `FIELD_NAME_LIST_IN_SCREEN_ORDER`, and type `ERROR_ID_BY_FIELD` in `ui/TransactionForm.tsx` as a `Record` of it, with no cast. In a scratch worktree see `type-check` fail twice: with `date` taken out of the list only, and with `date` taken out of the map only.
- [ ] 5. `transaction-categories.repository.ts`: `runDeleteTransaction(callback)` takes the callback only; the count of runs left moves out of the public signature (a private method). Still at most five runs, each in a new transaction, and the last refusal is thrown. `transaction-categories.repository.spec.ts` stays as it is.
- [ ] 6. `docs/ai/knowledge/testing.md`, the bullet on the background job: say when it has to be stopped, by the rule of `design.md`, decision 2, and name `delete-category-race.integration.spec.ts` as a spec that does not need it. That spec does not change.
- [ ] 7. `docs/architecture/target-architecture.md`: in §9, "A call without an answer", add the exception: `delete-account` shows a message of its own, so it has its own catch and calls `unstable_rethrow(error)` of `next/navigation` first. In §3, add `bulk-delete` to the readers of `period`: `create-bulk-delete-transactions-action.ts` uses `parsePeriod` and `getMonthDateRange`.
- [ ] 8. Knowledge delta: `ErrorCatcher` in `packages/port-fakes/AGENTS.md` (the intro, the layout, React as its only library), in the `port-fakes` line of the tree in §1 of `docs/architecture/target-architecture.md` and in the "Tests" rule of `packages/features/AGENTS.md` (a helper that two slices need goes there, because slices do not import each other); `type-guards` in the list of `src/shared/` in `apps/api/AGENTS.md`.
- [ ] 9. Gates: `pnpm --filter @supertool/e2e test:e2e --build src/specs/export.spec.ts`, then `pnpm gates` on the last commit, after the archive step.
