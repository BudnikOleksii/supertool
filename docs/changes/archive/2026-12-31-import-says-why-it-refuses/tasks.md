# Tasks

Story: #448

The API already refuses each of these files with the status 400 and the code `VALIDATION_ERROR`; only the English `message` says why, and the frontend never matches that text. Each refusal gets a `details.reason`, as `NO_TRANSACTIONS` has it since #439. The status, the code and the English messages stay, and `openapi.json` does not change (`details` is an open object).

| Reason | Key in `TRANSACTION_IMPORT_REFUSAL_REASON` | When |
|---|---|---|
| `INVALID_JSON` | `invalidJson` | the content of a `.json` file does not parse |
| `NOT_A_LIST` | `notAList` | the JSON parses, but is not an array |
| `INVALID_CSV` | `invalidCsv` | `csv-parse` rejects the `.csv` file: an open quote, a row with another number of fields |
| `MISSING_COLUMNS` | `missingColumns` | the first row lacks a required column; `details.missingColumnList` holds the missing names in the order Date, Category, Type, Amount, Currency |
| `TOO_MANY_ROWS` | `tooManyRows` | more than `TRANSACTION_IMPORT_MAX_ROWS` rows |

The order of the checks stays: a CSV file without any row is still `NO_TRANSACTIONS`, also when its header lacks a column.

## Messages

Keys under `errors` of `transactions-import.json`. The names of the columns are not translated, because the file has to hold them exactly so.

| Key | en | uk |
|---|---|---|
| `INVALID_JSON` | The file is not valid JSON. Check its content or export it again. | Файл не є коректним JSON. Перевірте його вміст або експортуйте його ще раз. |
| `NOT_A_LIST` | The JSON file does not hold a list of transactions. Choose a file whose content is a list. | JSON-файл не містить списку транзакцій. Оберіть файл, вміст якого є списком. |
| `INVALID_CSV` | The file is not valid CSV. Check that every row has the same number of columns and that every quote is closed. | Файл не є коректним CSV. Перевірте, що в кожному рядку однакова кількість стовпців і що всі лапки закриті. |
| `MISSING_COLUMNS` | The first line of the file must name every required column. Missing: {missingColumns}. | У першому рядку файлу мають бути назви всіх обовʼязкових стовпців. Бракує: {missingColumns}. |
| `TOO_MANY_ROWS` | The file has too many rows. The limit is {maxRows, number}. Choose a file with fewer rows. | У файлі забагато рядків. Обмеження: {maxRows, number}. Оберіть файл із меншою кількістю рядків. |
| `VALIDATION_ERROR` (new text) | The file could not be imported. Check the file and try again. | Не вдалося імпортувати файл. Перевірте файл і спробуйте ще раз. |
| `invalidRows` (new key, the old text of `VALIDATION_ERROR`) | The file could not be imported. Review the issues below, fix the file, and try again. | Не вдалося імпортувати файл. Перегляньте проблеми нижче, виправте файл і спробуйте ще раз. |

The message about the limit does not advise to split the file: identical rows are counted per file, so a split could turn some of them into duplicates.

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | API: `apps/api/src/modules/transactions/transactions-import.service.spec.ts` and, over HTTP, `apps/api/test/integration/transaction-import.integration.spec.ts`. Frontend: `create-preview-transaction-import-action.test.ts` and `create-execute-transaction-import-action.test.ts` in `packages/features/src/transactions-import/api/`, `ui/import-flow/ImportErrorPanel.test.tsx` of the same slice. Both together: `apps/e2e/src/specs/import.spec.ts` |
| B2 | the same files: `missingColumnList` and its names in the message, the number 3,000 in the message |
| B3 | `apps/e2e/src/specs/import.spec.ts`: each of the five files on `/transactions/import` and on `/uk/transactions/import` |
| B4 | `create-preview-transaction-import-action.test.ts` and `create-execute-transaction-import-action.test.ts` (an unknown reason becomes `VALIDATION_ERROR`), `ImportErrorPanel.test.tsx` (this code without row errors shows the general text), `apps/money-tracker/src/i18n/import-messages.test.ts` (the real texts of both languages). No e2e test: the API of the same version sends no unknown reason |

Acceptance criterion 1: the tests of items 2 to 6 are seen failing before their code; the e2e tests fail on the code of `origin/main` in a scratch worktree, which also reproduces each of the five reasons, and pass on the branch. The report holds both runs for the pull request.

Acceptance criterion 2: item 1. Acceptance criterion 3: `git diff origin/main -- apps/api/openapi.json` is empty; CI job `client-drift`. Acceptance criterion 4: item 10.

## Implementation

- [x] 1. One home for `parseRefusalReason`: `packages/shared/core/src/app-error/parse-refusal-reason.test.ts` first, then `parse-refusal-reason.ts` next to it. `parseRefusalReason(error: unknown, reasonList: readonly TReason[]): TReason | undefined` answers with the member of the list that equals `details.reason` of an `AppError`; anything else (another error, details that are null or no object, no reason, a reason that is no text, an unknown one) gives `undefined`. Use it in `prepare-import-error-state.ts` (`transactions-import`) and in `to-recurring-transaction-form-state.ts` (`recurring-transaction-form`) and delete both local copies. The existing tests of both slices stay green unchanged.
- [x] 2. API: `transactions-import.service.spec.ts` first: for each reason of the table, the preview and the import answer `VALIDATION_ERROR` with `details` equal to `{ reason }`, or `{ reason, missingColumnList }` for the columns; both an open quote and a row with a field too few are `INVALID_CSV`; exactly 3,000 rows are accepted and 3,001 refused; a file with a wrong row still has no `reason`. The present test "gives no reason for … invalid JSON" loses its JSON case, because the story changes it. Then extend `TRANSACTION_IMPORT_REFUSAL_REASON` in `packages/shared/config/src/api-limits/transaction-import.ts` and pass the reasons in `transactions-import.service.ts`.
- [x] 3. API over HTTP: `transaction-import.integration.spec.ts`: for each reason, on both paths, the answer has the status 400, the code and the `details`, and no transaction and no category is written.
- [x] 4. Actions: `create-preview-transaction-import-action.test.ts` and `create-execute-transaction-import-action.test.ts` first: each reason becomes the `code` of the state; `MISSING_COLUMNS` also carries `missingColumnList`; `MISSING_COLUMNS` with a list that is absent, empty or not a list of texts becomes `VALIDATION_ERROR`; an unknown reason stays `VALIDATION_ERROR`. Then `prepare-import-error-state.ts` and `missingColumnList?` in `ImportActionError` of `model/import-result.ts`.
- [x] 5. Screen: `ImportErrorPanel.test.tsx` first: the text of each reason, with "Type, Amount" as the missing columns and "3,000" as the limit, and no "Row errors" heading; `VALIDATION_ERROR` without row errors, or with an empty list, shows the general text; with row errors it shows the text of `invalidRows` above the list. Then `ImportErrorPanel.tsx`: it chooses the key `invalidRows` for `VALIDATION_ERROR` with a row error, and passes `missingColumns` (joined with ", ") and `maxRows` (`TRANSACTION_IMPORT_MAX_ROWS`) as values.
- [x] 6. Messages: `apps/money-tracker/src/i18n/import-messages.test.ts` first (the model is `bulk-delete-messages.test.ts` next to it): in both languages `errors.VALIDATION_ERROR` is the general text of the table and `errors.invalidRows` the one that points to the list. Then the texts of the table in `messages/en/transactions-import.json` and `messages/uk/transactions-import.json` in one commit.
- [x] 7. Copies of the messages, so that tests and stories show what the app shows: `ui/test-support/TestMessages.tsx` of the slice, `apps/storybook/src/stories/ImportFlow.stories.tsx` (its story with row errors needs `invalidRows`), `packages/surfaces/src/onboarding/ui/onboarding-screen/CategoriesStepWithImport.test.tsx`.
- [x] 8. e2e: in `import.spec.ts`, next to the files without transactions: five files (broken JSON, a JSON object, a CSV with an open quote, a CSV with a row but without Type and Amount, 3,001 rows) in both languages. The preview shows the exact text of the table, and the text that points to the issues below is not on the screen. The present test of an invalid file keeps its text. Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/import.spec.ts`. Visual QA of the message about the columns, the longest one with a value, on `/transactions/import` and in the import of the onboarding, as `docs/ai/knowledge/visual-qa.md` says.
- [x] 9. Living docs: `apps/api/AGENTS.md` (the bullet about the import: every refusal of a whole file by its content has a `details.reason`), `packages/shared/core/AGENTS.md` (`parseRefusalReason` in `app-error/`), `packages/features/AGENTS.md` where the slice `transactions-import` describes `model/import-result`. Then apply the delta to `docs/specs/import-export/spec.md` and move this folder to `docs/changes/archive/`.
- [x] 10. `pnpm gates` is green in the last commit.
