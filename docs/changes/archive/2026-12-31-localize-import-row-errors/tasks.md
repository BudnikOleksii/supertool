# Tasks

Story: #449

`parseImportRows` returns an error as an object instead of a finished text, and the API sends it so in `details.rowErrorList`. The screen builds the text from `reason` and `rowNumber`. The status, the code, `rowErrorCount` and the limit of 50 stay.

```ts
{ rowNumber: 2, reason: 'INVALID_TYPE', message: 'Row 2: "Type" must be "Expense" or "Income"' }
```

`message` is the whole English line of today, unchanged. The seed prints it, and the screen shows it for a kind it does not know: it still names the row, the column and what is expected, which a general text in Ukrainian could not.

## Kinds and messages

The kinds are a new constant `TRANSACTION_IMPORT_ROW_ERROR_REASON` (with its union type `TransactionImportRowErrorReason`) in `packages/shared/config/src/api-limits/transaction-import.ts`. The messages are keys under a new section `rowErrors` of `transactions-import.json`. The English ones equal the present text of the API.

| Reason (key in the constant) | en | uk |
|---|---|---|
| `INVALID_DATE` (`invalidDate`) | Row {rowNumber}: "Date" must be a day that exists, as MM/DD/YYYY or YYYY-MM-DD, with or without a time after a space | Рядок {rowNumber}: у стовпці «Date» має бути день, який існує, у форматі MM/DD/YYYY або YYYY-MM-DD, з часом після пробілу або без нього |
| `INVALID_CATEGORY` (`invalidCategory`) | Row {rowNumber}: "Category" must be a non-empty string | Рядок {rowNumber}: у стовпці «Category» має бути непорожній текст |
| `INVALID_TYPE` (`invalidType`) | Row {rowNumber}: "Type" must be "Expense" or "Income" | Рядок {rowNumber}: у стовпці «Type» має бути «Expense» або «Income» |
| `INVALID_AMOUNT` (`invalidAmount`) | Row {rowNumber}: "Amount" must be a number greater than 0 after rounding to two decimal places | Рядок {rowNumber}: у стовпці «Amount» має бути число, більше за 0 після округлення до двох знаків після коми |
| `INVALID_CURRENCY` (`invalidCurrency`) | Row {rowNumber}: "Currency" must be a known ISO 4217 currency code | Рядок {rowNumber}: у стовпці «Currency» має бути відомий код валюти за ISO 4217 |
| `INVALID_SUBCATEGORY` (`invalidSubcategory`) | Row {rowNumber}: "Subcategory" must be a string when present | Рядок {rowNumber}: у стовпці «Subcategory» має бути текст, якщо значення вказано |
| `NOT_AN_OBJECT` (`notAnObject`) | Row {rowNumber}: must be an object with Date, Category, Type, Amount and Currency fields | Рядок {rowNumber}: має бути обʼєктом із полями Date, Category, Type, Amount і Currency |

`{rowNumber}` has no `number` format, so the row 2999 stays "2999" as today, not "2,999".

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | `apps/money-tracker/src/i18n/import-messages.test.ts` (the real text of every kind in both languages), `apps/e2e/src/specs/import.spec.ts` (all seven kinds from the API to the screen, in both languages), `ui/import-flow/ImportErrorPanel.test.tsx` and the two action tests of `packages/features/src/transactions-import/` |
| B2 | the exact texts of `import-messages.test.ts` and `import.spec.ts`: column names, `Expense`, `Income`, `MM/DD/YYYY` and `YYYY-MM-DD` in both languages |
| B3 | the English texts of `import-messages.test.ts`; the limit and the total: `transactions-import.service.spec.ts`, `apps/api/test/integration/transaction-import.integration.spec.ts`, `ImportErrorPanel.test.tsx` and the present e2e test "says how many errors a file has…" |

| Acceptance criterion | Proof |
|---|---|
| A1 | `import-messages.test.ts` has one case per kind and language; all are seen failing before item 5. The Ukrainian e2e test is seen failing on the code of `origin/main` |
| A2 | `create-preview-transaction-import-action.test.ts`, `create-execute-transaction-import-action.test.ts` and `ImportErrorPanel.test.tsx`. No e2e test: the API of the same version sends no unknown kind |
| A3 | `apps/api/src/database/seeds/load-seed-data.spec.ts` and `apps/api/test/integration/seed-rejects-bad-row.integration.spec.ts`, whose expected texts do not change |
| A4 | `apps/api/openapi.json` is not in git: build it with `pnpm generate:client` on `origin/main` (scratch worktree) and on the branch and compare the two files; also the CI job `client-drift` |
| A5 | item 9 |

## Implementation

- [x] 1. Row check, `parse-import-rows.spec.ts` first: every wrong row of `WRONG_ROW_LIST` gives `{ rowNumber, reason, message }`, with the message of today. Add `reason` to `WrongRow` in `apps/api/test/helpers/import-rows.ts` and keep its `error` texts. Then add the constant to `packages/shared/config` and change `parse-import-rows.ts`.
- [x] 2. Seed: `load-seed-data.ts` joins the `message` of each error. `load-seed-data.spec.ts` and `seed-rejects-bad-row.integration.spec.ts` stay green with unchanged expectations; without this step they show `[object Object]`.
- [x] 3. Import over the API: `transactions-import.service.spec.ts` (its helper `getRowErrorList` drops everything that is no text, so it has to change) and `transaction-import.integration.spec.ts`: the exact objects for the preview and the import, still at most 50 with the total of 60. The service itself passes the list on and should need no change.
- [x] 4. Actions, both `create-{preview,execute}-transaction-import-action.test.ts` first: a known kind reaches the state with `rowNumber`, `reason` and `message`; an error whose `reason` is unknown, is absent or is the name of an object property (`constructor`), or whose `rowNumber` is no number, reaches it with its `message` only, and the errors next to it are kept in order; a list that is no list, or has an entry without a text as `message`, is ignored as today. Then `prepare-import-error-state.ts` (compare `reason` with the values of the constant) and the type of `rowErrorList` in `model/import-result.ts`.
- [x] 5. Messages: `import-messages.test.ts` first: the exact text of each row of the table above in both languages, and a row number of 2999 without a separator. Then the section `rowErrors` in `messages/en/transactions-import.json` and `messages/uk/transactions-import.json`, in one commit.
- [x] 6. Screen: `ImportErrorPanel.test.tsx` first: a known kind shows the translated text and not its `message` (give the two different texts in the test); an unknown kind shows its `message` next to a translated one; the limit, the total and the focus tests work with the new shape. Then `ImportErrorPanel.tsx`. Update the copies of the messages and the data in `ui/test-support/TestMessages.tsx`, `ui/ImportFlow.test.tsx` and `apps/storybook/src/stories/ImportFlow.stories.tsx`.
- [x] 7. e2e: in `import.spec.ts` a JSON file whose first row has a wrong value in all six fields (`Subcategory` is a number) and whose second row is a text; on `/transactions/import` and `/uk/transactions/import` the list holds exactly the seven texts, in the order Date, Category, Type, Amount, Currency, Subcategory, then the second row. The present tests of row errors keep their texts. Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/import.spec.ts`. Visual QA of the Ukrainian list, whose texts are longer, also at the phone width, as `docs/ai/knowledge/visual-qa.md` says.
- [x] 8. Living docs: `apps/api/AGENTS.md` (the bullet about `parseImportRows`: the shape of an error, and that a new kind needs a reason and its message in both languages), `packages/features/AGENTS.md` (`model/import-result` of `transactions-import`, and the fallback to `message`), `docs/ai/knowledge/testing.md` (the row `import-rows.ts`). Then apply the delta to `docs/specs/import-export/spec.md` and move this folder to `docs/changes/archive/`.
- [x] 9. `pnpm gates` is green in the last commit.
