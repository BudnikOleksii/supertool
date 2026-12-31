# Tasks

Story: #439

The API already refuses such a file ("File contains no transaction rows"), but its answer looks like any other `VALIDATION_ERROR`, so the screen cannot tell the reason. The answer gets `details.reason`, as the refusals of a recurring transaction have it (`RECURRING_TRANSACTION_REFUSAL_REASON`), and the screen shows a message of its own for it. The status 400 and the code `VALIDATION_ERROR` stay, and the generated client does not change (`details` is an open object). The frontend never matches the English `message` of the API.

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | `apps/e2e/src/specs/import.spec.ts`: a CSV file with only the header line, on `/transactions/import` and on `/uk/transactions/import` |
| B2 | the same test with a JSON file whose content is `[]`, on both paths |

Acceptance criterion 1: the unit tests of items 1 and 2 are seen failing before their code; the e2e test is run on the code of `origin/main` in a scratch worktree (fails) and on the branch (passes). The report holds both runs for the pull request.

## Implementation

- [ ] 1. API: `apps/api/src/modules/transactions/transactions-import.service.spec.ts` first: for `[]` and for a CSV with only the header, the preview and the import answer `VALIDATION_ERROR` with `details` equal to `{ reason: 'NO_TRANSACTIONS' }`; a file with a wrong row and a file that is not valid JSON have no `reason`. Then add `TRANSACTION_IMPORT_REFUSAL_REASON = { noTransactions: 'NO_TRANSACTIONS' }` and its type to `packages/shared/config/src/api-limits/transaction-import.ts`, and pass the reason in `assertRowListBounds` of `transactions-import.service.ts`.
- [ ] 2. Action: `create-preview-transaction-import-action.test.ts` and `create-execute-transaction-import-action.test.ts` in `packages/features/src/transactions-import/api/` first: an `AppError` with this reason becomes `{ status: 'error', code: 'NO_TRANSACTIONS' }`; an unknown reason, or one that is not a text, keeps `VALIDATION_ERROR`. Then read the reason in `api/import-file/prepare-import-error-state.ts` and add its type to `ImportErrorKey` in `model/import-result.ts`.
- [ ] 3. Message: `ui/import-flow/ImportErrorPanel.test.tsx` first: the code `NO_TRANSACTIONS` shows its own text and no "Row errors" heading. Then add `errors.NO_TRANSACTIONS` to `apps/money-tracker/messages/en/transactions-import.json` and `messages/uk/transactions-import.json` in one commit, and to `ui/test-support/TestMessages.tsx`:
  - en: "The file has no transactions. Choose a file with at least one transaction."
  - uk: "У файлі немає транзакцій. Оберіть файл, у якому є принаймні одна транзакція."
- [ ] 4. e2e: in `apps/e2e/src/specs/import.spec.ts`, for each of the two files and each of the two languages: the preview shows the text of item 3, and the text that points to the issues below is not on the screen. Run this spec: `pnpm --filter @supertool/e2e test:e2e --build src/specs/import.spec.ts`.
- [ ] 5. Visual QA of the message on `/transactions/import`, as `docs/ai/knowledge/visual-qa.md` says.
- [ ] 6. Living docs: in `apps/api/AGENTS.md`, the bullet about the import and its row check names `details.reason` for a file without rows.
- [ ] 7. Archive: apply the delta to `docs/specs/import-export/spec.md` and move this folder to `docs/changes/archive/`.
- [ ] 8. `pnpm gates` is green in the last commit.
