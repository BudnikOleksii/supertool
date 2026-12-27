# Tasks

Story: #343

## Decisions

- **One check.** The row check moves out of `transactions-import.service.ts` into a pure function in `apps/api/src/shared/transaction-import/`. It takes the raw rows (`unknown[]`) and returns the records and the list of errors (`Row <n>: "<field>" …`). It throws nothing. The service keeps what is about the upload: parsing, the row limit, the cap of 50 reported errors and the `BadRequestException`. The seed has no row limit and no cap: its error lists every wrong row.
- **Amounts are strings after the check** (note of the story, hard rule 1). The check returns `convertAmountToString(value)`, so `SeedSourceRecord.Amount` is a `string`. The function gives the same result when it runs twice, so no import key changes. A number is accepted only in the raw row.
- **Text of the amount error:** `"Amount" must be a number greater than 0 after rounding to two decimal places`. It is true for `0.004` too, which rounds to 0 and is refused today. No rule for the amounts changes.
- **The type is safe twice.** The check refuses an unknown type, and `normalizeTransactionType` throws on one instead of answering `expense`. The seed now accepts what the import accepts, for example `income` in lower case, which it stored as an expense before.
- **The row is named before the first write of the seed.** `runSeed` already loads the file before it creates the operator. The migrations of the start run earlier and stay as they are. The start fails, as it does today with a bad file.
- **A test needs a seed file of its own:** `runSeed` gets an optional `dataDir`, by default the directory of today. No environment variable.
- **The old positions are a constant of their own** (3000) in `build-import-key.ts`. It is not in `@supertool/config`: it describes keys of the past, and only this file reads it. The migration `0008_content_import_keys` has its own `generate_series(0, 2999)` and does not change.

Files that change:

- `apps/api/src/shared/transaction-import/`: the new check and its spec, a new `normalize-transaction-type.spec.ts`, `normalize-transaction-type.ts`, `parse-seed-date.ts`, `build-import-key.ts`, `seed.types.ts`, and the specs whose records hold a number as amount
- `apps/api/src/modules/transactions/transactions-import.service.ts` and its spec
- `apps/api/src/database/seeds/load-seed-data.ts`, a new `load-seed-data.spec.ts` next to it, `apps/api/src/database/run-seed.ts`
- a new `apps/api/test/integration/seed-rejects-bad-row.integration.spec.ts`, and the integration specs whose `SeedSourceRecord` holds a number as amount
- `apps/api/AGENTS.md`, `docs/modernization/tasks/DEBT-02-import-seed-engine.md`, `docs/specs/import-export/spec.md`, `docs/specs/operations/spec.md`, and this folder

No DTO, no controller, no migration and nothing generated changes.

## Proof of each behaviour

Paths are relative to `apps/api/`. Scenario names refer to the deltas in `specs/`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `src/modules/transactions/transactions-import.service.spec.ts` (import) and `src/database/seeds/load-seed-data.spec.ts` (seed), with the same wrong rows and the same error texts | 1.2, 2.2 |
| B2 | `test/integration/seed-rejects-bad-row.integration.spec.ts` | 2.4 |
| B3 | `src/shared/transaction-import/normalize-transaction-type.spec.ts`, and the row with the type `Transfer` in `test/integration/seed-rejects-bad-row.integration.spec.ts` | 1.4, 2.4 |
| B4 | `src/modules/transactions/transactions-import.service.spec.ts` | 1.1 |
| B5 | `src/shared/transaction-import/plan-import.spec.ts` and `find-key-parent-name.spec.ts` | 3.1, 3.2 |

Write each test before its code, run it, and keep the failure for the PR body. A test that is green on the old code is a regression guard: see it fail once with a deliberate break in a scratch worktree (`phase-rules.md`, "Old or broken code"). The guard known now is 2.1.

## 1. One check of a row (B1, B3, B4)

- [ ] 1.1 In `transactions-import.service.spec.ts`: the whole error text for the amounts `0`, `-5`, `0.004` and `abc`, and an import of `10.005` that passes `10.01` on. The old text fails.
- [ ] 1.2 In the same spec, assert the whole error text of one wrong value for each of the six fields and for a row that is not an object. The existing assertions of the import errors stay as they are.
- [ ] 1.3 Move the check to `src/shared/transaction-import/` with a co-located spec, and use it in the service. The amount of a record becomes a string: the two tests of a valid JSON import that expect the number `1588.29` expect `'1588.29'`, and the records of other tests hold strings. Raw rows of a file may still hold numbers. Remove `seedSourceRecordSchema`; `SeedSourceRecord` becomes a plain type.
- [ ] 1.4 `normalize-transaction-type.spec.ts`: `Income` and `Expense` are mapped, `Transfer`, `income` and an empty string throw. Then change the function. The check has already made `income` to `Income`, so no caller passes the lower case.
- [ ] 1.5 `parse-seed-date.spec.ts`: `2025-02-30` and `02/29/2025` throw. Then call `checkIsCalendarDate` in `parseSeedDate`, and drop the second call from the check.

## 2. The boot seed (B1, B2, B3)

- [ ] 2.1 `load-seed-data.spec.ts`, "The seed file of the repository": 1880 records, and one SHA-256 over the joined list of `buildImportKeyList(recordList)`. A key holds every stored field and the names of the categories. Get the expected digest from the code of `origin/main` in a scratch worktree, before any change here, and write it into the test as a constant.
- [ ] 2.2 `load-seed-data.spec.ts`, with a file in a temporary directory that the test removes: the error names the file, the row and the field for each of the six fields and for a row that is not an object; 51 wrong rows are all named; a file that is not an array is refused; `income` in lower case is loaded as `Income`. Then use the check in `load-seed-data.ts`.
- [ ] 2.3 Give `runSeed` the optional `dataDir`. Do this before 2.4, so that 2.4 fails on the behaviour and not on the missing option.
- [ ] 2.4 `seed-rejects-bad-row.integration.spec.ts`: a migrated database without an operator, and a file with one valid row and then one wrong row. For each of the six fields `runSeed` rejects with `Row 2` and the field, and `users`, `accounts`, `transaction_categories` and `transactions` are empty. Every case starts with empty tables, also after a failed one. On the old `load-seed-data.ts` the type `Transfer` is stored as an expense, and the wrong date and amount fail with an error of the database that names no row, after the operator was created.

## 3. The old positions (B5)

- [ ] 3.1 In `plan-import.spec.ts` and `find-key-parent-name.spec.ts`, mock `TRANSACTION_IMPORT_MAX_ROWS` as 10 and write the positions as literals: 2999 is found, and in `find-key-parent-name.spec.ts` 3000 is not. Both cases of 2999 fail while the range follows the limit. Keep the mock after the change: it is what makes the test fail when somebody links the two again.
- [ ] 3.2 Give `LEGACY_ROW_INDEX_LIST` its own constant and remove the import of the limit from `build-import-key.ts`.

## 4. Docs and archive

- [ ] 4.1 `DEBT-02`, items 5, 8, 9 and 12: the verdict says what was done, with #343. The card stays open: items 4 and 13 are open.
- [ ] 4.2 `apps/api/AGENTS.md`, "Database": the import and the boot seed use one check of a row, and where it is; a bad seed file stops the start before the first write of the seed; the range of the old positions does not follow the row limit.
- [ ] 4.3 Apply both deltas to `docs/specs/import-export/spec.md` and `docs/specs/operations/spec.md`. In the Purpose of `import-export`, the sentence about the rules that are not described yet becomes true again: the check of a row is described now.
- [ ] 4.4 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-boot-seed-rejects-bad-row/`.

## 5. Gates and PR body

- [ ] 5.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment. `seed.integration.spec.ts` is green with its assertions unchanged: the rows, categories and sums of the seed are the same as before.
- [ ] 5.2 `pnpm gates` is green on the last commit of the branch.
- [ ] 5.3 Hand over for the PR body, in the report of the phase: how each new test was seen to fail, and why that was the right reason; a true `Knowledge delta:` line.
