# Tasks

Story: #406

The new text of the error, the same for every wrong date: `"Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space`. Only the text changes; the import accepts and refuses the same rows as before.

Files that change:

- `apps/api/test/helpers/import-rows.ts`: the expected text and one more wrong row
- `apps/api/src/shared/transaction-import/parse-import-rows.ts`: the text
- `apps/api/src/modules/transactions/transactions-import.service.spec.ts`: the preview case
- `docs/specs/import-export/spec.md`, this folder

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1, the text for a wrong date in both formats | `apps/api/src/shared/transaction-import/parse-import-rows.spec.ts` |
| B1, the user gets it from the import and from the preview | `apps/api/src/modules/transactions/transactions-import.service.spec.ts` |
| The seed gives the same text (spec scenario) | `apps/api/src/database/seeds/load-seed-data.spec.ts`, over the shared list |

## Steps

- [x] 1. In `import-rows.ts`, set `DATE_ERROR` to the new text and add to `WRONG_FIELD_ROW_LIST` a row with the date `2027-02-29` and a label of its own (`a wrong ISO date`). The three specs above read the list through `WRONG_ROW_LIST`. The integration spec `seed-rejects-bad-row.integration.spec.ts` reads `WRONG_FIELD_ROW_LIST` too and needs no change.
- [x] 2. In `transactions-import.service.spec.ts`, add a case for the preview (`previewImport`) of a CSV made with `buildCsvFile` and the line `2027-02-29,Food,Expense,10,UAH,`: the refusal holds exactly one row error, `Row 1: ` and the new text. Export `DATE_ERROR` for it.
- [x] 3. Run the three specs before the code changes and keep the failures for the PR body (A1).
- [x] 4. Change the text in `buildRowFieldErrorList` of `parse-import-rows.ts`. Run the three specs again and keep the result for the PR body (A1).
- [x] 5. Apply the delta to `docs/specs/import-export/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-import-date-error-formats/`.
- [x] 6. `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [x] 7. `pnpm gates` is green in the last commit of the branch (A2).
