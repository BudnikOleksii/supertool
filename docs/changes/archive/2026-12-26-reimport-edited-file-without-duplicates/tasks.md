# Tasks

Story: #341

Read `design.md` first: the form of the key, the search for an old key and the SQL of the migration are decided there.

Files that change:

- `apps/api/src/shared/transaction-import/build-import-key.ts`, `find-key-parent-name.ts` and their specs; new `plan-import.ts` with a spec
- `apps/api/src/database/seeds/seed-transactions.ts`, `apps/api/src/database/count-wrong-links.ts`; one shared read of the import keys under `apps/api/src/database/`
- `apps/api/src/modules/transactions/transactions.repository.ts`, `transactions-import.service.ts` and its spec
- new migration `apps/api/src/database/migrations/0008_*.sql` with its files in `meta/`; `schemas/transactions.ts` does not change
- new `apps/api/test/integration/import-edited-file.integration.spec.ts` and `import-key-migration.integration.spec.ts`; `count-wrong-links.integration.spec.ts`
- `apps/money-tracker/messages/{en,uk}/transactions-import.json` (`previewHint`) and the copies of this text in the tests of `packages/features` and `packages/surfaces`
- `apps/api/AGENTS.md`, `docs/modernization/tasks/DEBT-02-import-seed-engine.md`, `docs/specs/import-export/spec.md`, and this folder

No DTO, no controller and nothing in the generated client changes.

## Proof of each behaviour

Scenario names refer to `specs/import-export/spec.md`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `build-import-key.spec.ts`, `import-edited-file.integration.spec.ts` | 1.1, 1.2, 2.1 |
| B2 | `import-edited-file.integration.spec.ts`, `plan-import.spec.ts` | 1.3, 2.1–2.3 |
| B3 | `import-key-migration.integration.spec.ts` | 3.2 |
| B4 | `import-key-migration.integration.spec.ts`, `plan-import.spec.ts` | 1.3, 3.3, 3.4 |
| B5 | `import-edited-file.integration.spec.ts`; the reason is in the DEBT-02 card | 2.4, 5.2 |

Write each test before its code, run it, and keep the failure for the PR body. A test that is green on the old code is a regression guard: see it fail once with a deliberate break in a scratch worktree (`phase-rules.md`, "Old or broken code").

## 1. The rules, without a database

- [x] 1.1 `build-import-key.spec.ts`: the old key becomes `buildLegacyImportKey`. Its two pinned literals stay unchanged, because stored keys depend on them.
- [x] 1.2 `build-import-key.spec.ts`: the new key of each row of a list, in the form of `design.md` 1. Cases: another position in the file gives the same key; identical rows get the ordinals 0, 1, 2; rows that differ only in the time of `Date`, in `10.5` and `10.50`, or in a missing and an empty subcategory are identical; a change of any field gives another key. Pin one literal, because the SQL has to give the same.
- [x] 1.3 `plan-import.spec.ts`: from the rows of a file, the new keys that exist and the old keys of the account, it says for each row whether it is known, and gives its key (`design.md` 2). Cases: an old key at the same position; an old key at another position, at 0 and at `TRANSACTION_IMPORT_MAX_ROWS - 1`; three identical rows, where two have the new key and one the old; the same with a fourth row, which is the only new one; one old key never makes two rows known; no old key, and then no old key is computed.

## 2. The import, the preview and the boot seed

`import-edited-file.integration.spec.ts` boots the app once, with a user for each test. Run 2.1 over HTTP and by calling `seedTransactions` with a record list, because `runSeed` reads a fixed file. Before each import also ask for the preview, and compare `newRows` and `duplicateRows` with what the import then does.

- [x] 2.1 Scenarios "A row is added at the start", "A row is removed", "The rows have another order", "Identical rows", "One more identical row" and "The content of a row is changed in the file". Assert the ids and contents of the transactions, not only counts.
- [x] 2.2 Scenarios "A transaction was edited after the import" and "A category was renamed after the import". The second one asserts that the import and the preview name no category "Food" to create, and that the database has no new "Food".
- [x] 2.3 `seed-transactions.ts` and `transactions-import.service.ts` both use `plan-import.ts` and the same read of the keys. Only new rows are inserted, and only they go into `deriveCategoryHierarchy` (`design.md` 5); the names that look alike still come from all rows. `onConflictDoNothing` stays, as the guard against two imports at once. `skippedDuplicates` stays the number of rows minus the number inserted.
- [x] 2.4 Scenario "A transaction that was entered by hand". It is a guard for the closing of item 7. Two equal transactions entered by hand can exist too.
- [x] 2.5 Adapt the repository double in `transactions-import.service.spec.ts`.

## 3. The migration

- [x] 3.1 `pnpm --filter @supertool/api db:generate --custom --name=<name>` writes the empty file and its `meta/` entries. Fill it with the one `UPDATE` of `design.md` 3.
- [x] 3.2 `import-key-migration.integration.spec.ts`. Apply only the migrations before the new one (a temporary folder with a cut journal), boot the app, create the old state of all users, then apply all migrations once. The old state: import a file over HTTP, then replace each new key by `buildLegacyImportKey` of the same row. Edit and rename over HTTP. Assertions of the scenario "The keys are converted":
  - every transaction with unchanged content has exactly the key that the TypeScript code gives for its row of the file. Include Ukrainian names, a row without a subcategory, an amount like `10.5`, and two users with the same file;
  - every other column of all rows of `transactions`, `updated_at` included, and all rows of `transaction_categories` are equal before and after;
  - transactions without a key still have none, and a key that proves nothing is unchanged.
- [x] 3.3 Same spec, the scenarios "The same file after the conversion" and "An edited file after the conversion": each for an untouched account, an edited transaction, a renamed main category, a renamed subcategory and a transaction that was moved to another category. In the edited file a row is added at the start, so that every position is another one. Use a separate user for the edited file: it must be right without an import of the unchanged file before it.
- [x] 3.4 Same spec, scenario "Identical rows after the conversion": three identical rows that are not next to each other, the first one edited before the migration; then the same file, and a file with a fourth one. Before the migration, assert that the old state has three transactions with three different old keys.
- [x] 3.5 Measure, once and by hand, in a Postgres container under your own compose project that you remove afterwards: the migration on an account with `TRANSACTION_IMPORT_MAX_ROWS` imported transactions, built from the rows of the seed file and repeated with other dates up to the maximum. Once with all keys convertible and once with none (every category renamed). Then the preview of a file with the maximum of new rows for the second account. Never use or ask for a real database.

## 4. The command that counts wrong links

- [x] 4.1 `find-key-parent-name.spec.ts`: a new key proves its parent by the content part alone; an old key as before.
- [x] 4.2 `count-wrong-links.integration.spec.ts`: every scenario of "A command counts the transactions with a wrong link" holds with the old and with the new keys.

## 5. Texts, docs and archive

- [x] 5.1 `previewHint` in both locales, in one commit. English: "Rows that were imported before are recognized by their content: if you add, remove or move rows and import the file again, only the new rows are added. Amounts with more than two decimal places are rounded half-up during import." The Ukrainian text says the same; its sentence about amounts stays. Update the copies in `ImportPreviewPanel.test.tsx`, `TestMessages.tsx` of `transactions-import`, and `packages/surfaces/src/transactions/ui/test-support/messages.ts`.
- [x] 5.2 `DEBT-02`: item 1 is fixed, with #341. Item 7 is closed, with #341 and the reason of `design.md` 4. The status of the card stays.
- [x] 5.3 `apps/api/AGENTS.md`, "Database": the form of the key, that old keys can still exist and are compared, and that the content of the key is written in TypeScript and in the migration. Check the line on `db:seed`.
- [x] 5.4 Apply the delta to `docs/specs/import-export/spec.md`. Its Purpose says which rules of the engine are described: add how a known row is recognised.
- [x] 5.5 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-reimport-edited-file-without-duplicates/`.

## 6. Gates and PR body

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`, and the same for `@supertool/features` and `@supertool/surfaces`, run as `pnpm gates test --filter=…`, which sets the environment.
- [x] 6.2 `pnpm gates` is green on the last commit of the branch.
- [ ] 6.3 PR body: the times of 3.5 and how the data was made; what happens to a key that the migration cannot convert; the limits of `design.md` 6, among them that there is no way back to the old code without a database backup; how each new test was seen to fail; that the PR needs the label `approved` of the owner; a true `Knowledge delta:` line.
