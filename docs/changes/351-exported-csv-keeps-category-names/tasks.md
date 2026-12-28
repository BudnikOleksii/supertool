# Tasks

Story: #351

Read `design.md` first: the rule of the guard and the place where the import removes it are decided there.

Files that change:

- `apps/api/src/modules/transactions/`: new `csv-formula-guard.ts` and `csv-formula-guard.spec.ts`; `export/format-transactions-as-csv.ts` and its spec; `transactions-import.service.ts` and its spec
- `apps/api/test/helpers/import-client.ts`, new `apps/api/test/integration/csv-round-trip.integration.spec.ts`
- docs: section 5

`parse-import-rows.ts`, the DTOs, the API contract and the frontend stay as they are.

## Proof of each behaviour

Paths are relative to `apps/api/`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `test/integration/csv-round-trip.integration.spec.ts`, `src/modules/transactions/transactions-import.service.spec.ts` | 2.1–2.3 |
| B2 | `src/modules/transactions/csv-formula-guard.spec.ts`, `src/modules/transactions/transactions-import.service.spec.ts` | 1.2, 2.2 |
| B3 | `test/integration/csv-round-trip.integration.spec.ts`, `src/modules/transactions/csv-formula-guard.spec.ts`, `src/modules/transactions/export/format-transactions-as-csv.spec.ts` | 3.1–3.4 |
| B4 | `test/integration/csv-round-trip.integration.spec.ts`, `src/modules/transactions/transactions-import.service.spec.ts` | 4.1, 4.2 |

Keep the order of the sections: the tests of B3 pass on `main` and fail only between sections 2 and 3, when the import removes the guard and the export does not yet guard `'=Food`. Note each failure for the PR body when you see it.

## 1. The shared rule

- [ ] 1.1 Move the rule and the prefix out of `format-transactions-as-csv.ts` into `csv-formula-guard.ts` as `addFormulaGuard`, without a change of behaviour. `escapeCsvField` calls it. Every existing test of the export stays green and unedited.
- [ ] 1.2 Test `removeFormulaGuard`, then write it:
  - it takes one apostrophe from `'` + `=x`, `+x`, `-x`, `@x`, a tab and `x`, a carriage return and `x`, and from `'` + spaces or a no-break space + each of `=`, `+`, `-`, `@`;
  - it leaves `'90s`, `'Food`, `'`, an empty text, `=Food` and `Food` as they are.

## 2. The import removes the guard (B1, B2)

- [ ] 2.1 `import-client.ts`: a way to download the CSV export of an account over HTTP, and to preview and import a file with a given name and text. The requests with a `recordList` use the same upload and keep their signatures.
- [ ] 2.2 Test in `transactions-import.service.spec.ts`: from a CSV, `'=Food` with the subcategory `'-Bar` reaches the repository as `=Food` and `-Bar`; `'90s` and `'Food` arrive unchanged; the amount `'+5` is still refused as a wrong `Amount`. Then `parseCsvRowList` removes the guard from `Category` and `Subcategory`.
- [ ] 2.3 Test in `csv-round-trip.integration.spec.ts`, scenario "An exported file is imported into the same account": import as JSON one row per name, as a category and as a subcategory, for names that start with `=`, `+`, `-` and `@`, for spaces or a tab before `=`, for a tab before a plain name, and for `'90s`. Download the CSV and check that it holds `'=`, so the guard was at work. The preview says that every row is a duplicate and names no category; the import adds nothing; the transactions and the category names are the same as before. **Fails on `main`**: it creates the names with an apostrophe.
- [ ] 2.4 Test there, scenario "An exported file is imported into another account": a new user who imports the same file gets exactly the category names of the first one. **Fails on `main`**.

## 3. A name that starts with an apostrophe and a sign (B3)

- [ ] 3.1 Test in `csv-round-trip.integration.spec.ts`, scenario "Names that differ only in the apostrophe": one account with `=Food`, `'=Food` and `''=Food`, as categories and as subcategories. Its CSV adds nothing to the same account, and gives a new account the same three names. See it fail now: the file holds `'=Food` twice.
- [ ] 3.2 Test `addFormulaGuard`: `'=Food` becomes `''=Food`, and `''=Food` becomes `'''=Food`; the same for an apostrophe before each other trigger and before spaces with a sign; `'90s` and `'Food` stay as they are. Then the rule ignores leading apostrophes.
- [ ] 3.3 Test in `csv-formula-guard.spec.ts`: for every text of 1.2 and 3.2, `removeFormulaGuard(addFormulaGuard(text))` is the text.
- [ ] 3.4 Test in `format-transactions-as-csv.spec.ts`: `escapeCsvField` writes `'=Food` as `''=Food` and leaves `'90s`. The existing assertions of this file do not change.

## 4. JSON stays as it is (B4)

- [ ] 4.1 Test in `transactions-import.service.spec.ts`: `'=Food` in a JSON file reaches the repository as `'=Food`.
- [ ] 4.2 Test in `csv-round-trip.integration.spec.ts`: a JSON file with `=Food` and `'=Food` stores both names as they are, and the JSON export of that account adds nothing when it is imported again.
- [ ] 4.3 Both are regression guards that pass on `main`. See them fail in a scratch worktree (`phase-rules.md`) where `parseJsonRowList` removes the guard too. See the unchanged names of 1.2 and 2.2 fail there as well, with a `removeFormulaGuard` that takes away every leading apostrophe.

## 5. Docs and archive

- [ ] 5.1 `docs/modernization/tasks/DEBT-04-api-robustness-tests.md`, row 17: `done in #351: …` with what was done, in the style of row 5. The status of the card stays.
- [ ] 5.2 `apps/api/AGENTS.md`, next to the lines about the import: the export and the CSV import share `csv-formula-guard.ts`; a change of the rule changes both directions.
- [ ] 5.3 `docs/ai/knowledge/testing.md`, the row of `import-client.ts`: the CSV export and the import of a file.
- [ ] 5.4 Apply the delta to `docs/specs/import-export/spec.md`.
- [ ] 5.5 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-exported-csv-keeps-category-names/`.

## 6. Gates and PR body

- [ ] 6.1 `pnpm turbo run test --filter=@supertool/api --force` (the integration specs need Docker).
- [ ] 6.2 `pnpm gates` is green on the last commit of the branch.
- [ ] 6.3 Hand over for the PR body, in the report of the phase: how each new test was seen to fail and why that was the right reason; that no existing assertion of the export guard changed, and why the protection still holds (`design.md` 1); the second limit of `design.md` 3; a true `Knowledge delta:` line, which names `apps/api/AGENTS.md` and `docs/ai/knowledge/testing.md`.
