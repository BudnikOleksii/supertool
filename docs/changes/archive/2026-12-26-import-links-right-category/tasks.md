# Tasks

Story: #340

Files that change:

- `apps/api/src/shared/transaction-import/derive-category-hierarchy.ts` and its spec; `build-import-key.ts` and its spec; new `category-key.ts` and `find-key-parent-name.ts`, each with a spec
- `apps/api/src/database/seeds/seed-transactions.ts`; new `apps/api/src/database/count-wrong-links.ts`
- new `apps/api/src/count-wrong-links.ts` (the entry point, next to `seed.ts`); `apps/api/package.json` (the script)
- `apps/api/src/modules/transactions/transactions.repository.ts`, `transactions-import.service.ts` and its spec
- new `apps/api/test/integration/import-category-links.integration.spec.ts` and `count-wrong-links.integration.spec.ts`
- `packages/features/src/transactions-import/ui/import-flow/ImportPreviewPanel.tsx` and its test: the React key only (`design.md`, decision 2)
- `apps/api/AGENTS.md`, `docs/modernization/tasks/DEBT-02-import-seed-engine.md`, `docs/specs/import-export/spec.md`, and this folder

No DTO, no controller, no migration and nothing generated changes.

## Proof of each behaviour

Scenario names refer to `specs/import-export/spec.md`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `import-category-links.integration.spec.ts`, `derive-category-hierarchy.spec.ts` | 1.1, 2.1–2.3 |
| B2 | `import-category-links.integration.spec.ts` | 2.1 |
| B3 | `import-category-links.integration.spec.ts` | 2.2 |
| B4 | `import-category-links.integration.spec.ts`, `transactions-import.service.spec.ts` | 3.1, 3.2 |
| B5 | `count-wrong-links.integration.spec.ts`, `find-key-parent-name.spec.ts` | 4.1–4.4 |

Write each test before its code, run it, and keep the failure for the PR body. A test that is green on the old code is a regression guard: see it fail once with a deliberate break in a scratch worktree (`phase-rules.md`, "Old or broken code").

## 1. The hierarchy of a file

- [x] 1.1 `derive-category-hierarchy.spec.ts`: one name as income and as expense gives two main categories; the same subcategory name under both gives two subcategories, each with the type of its own row; the same subcategory name under two parents gives two entries; repeated rows give one entry.
- [x] 1.2 `category-key.ts`: one function builds the key of a main category from (name, type) and one the key of a subcategory from (parent, name, type). Names are arbitrary user text, so the key cannot be a plain join that two different triples share; its spec shows that. The hierarchy, the seed and the preview all use these functions. A child of the hierarchy belongs to the main category (`parentName`, `type`).

## 2. Links of the import and of the boot seed

`import-category-links.integration.spec.ts` boots the app once. Run the cases of 2.1 and 2.2 on both paths: over HTTP (`POST /api/v1/transactions/import`), and by calling `seedTransactions` with a record list for a second user, because `runSeed` reads a fixed file. Assert for each transaction the name and type of its category and the name and type of the parent, not only counts.

- [x] 2.1 Scenario "One subcategory name under two parents".
- [x] 2.2 Scenarios "One name as income and as expense" and "One subcategory name with both types under one parent name".
- [x] 2.3 Scenarios "The name exists already with the other type", "The subcategory exists already under another parent" and "The categories exist already", over HTTP.
- [x] 2.4 `seed-transactions.ts`: `selectCategoryIdByName` becomes a lookup by the keys of 1.2. Main categories are the rows without a parent, by (name, type). Subcategories are found by (id of the parent, name, type). The unique constraint of the table already has these columns, so there is no migration.

## 3. The preview

- [x] 3.1 Scenarios of "The preview names every category that the import creates", in `import-category-links.integration.spec.ts`: preview, then import the same file, then compare the two lists, duplicates included, with the names of the category rows that are new in the database and with `topLevelCategoriesCreated` and `childCategoriesCreated`. For the boot seed: compare the preview for a user with what `seedTransactions` then creates for the same user and rows.
- [x] 3.2 `transactions-import.service.spec.ts`: adapt the repository double and the test "diffs derived categories against the existing name sets"; add the case of a name that exists with the other type and of one that exists under another parent.
- [x] 3.3 Replace `findCategoryNameSetsByUserId` with a read that gives the existing categories with their type and parent, so that the service compares by the keys of 1.2. A subcategory counts as existing only when its parent is a main category with the name and the type of the file. Replace `buildUniqueNameListToCreate`: one entry per category, so a name may occur twice.
- [x] 3.4 `ImportPreviewPanel.test.tsx`: a preview with the same subcategory name twice shows both, and React logs no key error (spy on `console.error`). Then make the `key` of `CategoryListBlock` unique for repeated names, without disabling a lint rule. Nothing else of the screen changes.

## 4. The command that counts wrong links

- [x] 4.1 `build-import-key.spec.ts`: pin the hash of one record with a subcategory and one without, as literals taken from the present code. This is a guard: the keys must not change in this story. Then split `buildImportKey`, so that a key can also be built from fields that are stored already (date, names, type, amount, currency, row index).
- [x] 4.2 `find-key-parent-name.ts` with its spec: given a stored transaction, its subcategory name and a list of parent names, it returns the parent name whose key matches at a row index below `TRANSACTION_IMPORT_MAX_ROWS`, or nothing. Cases: the current parent; another parent; the last index; no match. It tries the current parent first over all indexes.
- [x] 4.3 `count-wrong-links.integration.spec.ts`, scenarios of "A command counts the transactions with a wrong link". Start Postgres, migrate, insert the rows directly with keys from `buildImportKey`, and run the built command as a child process (`buildApi()`, as `build-output.integration.spec.ts` does). First only right links, then add one wrong link of each kind and an edited one. Around each run compare all rows of `users`, `transactions` and `transaction_categories`, before and after.
- [x] 4.4 `src/database/count-wrong-links.ts` reads in one transaction with `accessMode: 'read only'` and `isolationLevel: 'repeatable read'`, for each user apart. `src/count-wrong-links.ts` follows `seed.ts` (`parseEnv`, exit code 1 with the message on an error), closes its pool and prints counts only: never a name, an amount, an id or an email. It neither migrates nor seeds.
- [x] 4.4a After the first review: the parent is compared by name and type. Scenarios "The parent has the right name and the other type" and "The subcategory and its parent have the other type", and a guard for a right link when both main categories have the name.
- [x] 4.5 `package.json`: `"db:count-wrong-links": "nest build && node --env-file-if-exists=.env dist/count-wrong-links.js"`.

## 5. Docs and archive

- [x] 5.1 `apps/api/AGENTS.md`: the command under "Commands", and in "Database" one line on how a category is resolved.
- [x] 5.2 `DEBT-02`: the verdict of item 2 says what was done, with #340, and that wrong links are counted and not repaired. Row 20 rests on "the API removes duplicate names": correct it, with #340. The status of the card stays.
- [x] 5.3 Apply the delta to `docs/specs/import-export/spec.md`. Its Purpose says that the rules of the engine are not described: change it to say that the rules for categories are, and the other rules of a row are not yet.
- [x] 5.4 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-import-links-right-category/`.

## 6. Gates and PR body

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force` and `pnpm turbo run test --filter=@supertool/features --force`, run as `pnpm gates test --filter=…`, which sets the environment.
- [x] 6.2 `pnpm gates` is green on the last commit of the branch.
- [x] 6.3 PR body: how each new test was seen to fail; no figure from a real database; that the command has to run before the story about the import key is merged; a true `Knowledge delta:` line.
