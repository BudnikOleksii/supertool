# Tasks

Story: #345

Read `design.md` first: who asks for the new preview, how the token travels and where the message stands are decided there.

Files that change:

- `packages/features/src/transactions-import/`: `model/import-result.ts`, `api/create-execute-transaction-import-action.ts`, `api/import-file/prepare-import-error-state.ts`, `ui/ImportFlow.tsx`, `ui/import-flow/{use-import-flow,use-import-step}.ts`, `ui/import-flow/ImportErrorPanel.tsx` with its styles, new `ui/import-flow/OutdatedPreviewAlert.tsx`, `ui/test-support/TestMessages.tsx`, and the tests next to them
- `apps/money-tracker/messages/{en,uk}/transactions-import.json`
- the way of the token to the API: `packages/shared/core/src/ports/backend-api.ts`, `packages/adapters/backend-api/src/create-transactions-api.ts` and its test, `packages/app-shell/src/server-actions/transactions-import.test.ts`
- `packages/surfaces/src/onboarding/ui/onboarding-screen/CategoriesStepWithImport.test.tsx` (test only)
- new `apps/storybook/src/stories/ImportFlow.stories.tsx`, `apps/storybook/.storybook/main.ts` and the stub of the navigation next to it
- `apps/e2e/src/specs/import.spec.ts`, `apps/e2e/src/specs/onboarding.spec.ts`, and `apps/e2e/src/support/sample-transactions.ts` when both need a helper
- docs: section 6

The API, the generated types and client, and the binding `packages/app-shell/src/server-actions/transactions-import.ts` stay as they are.

## Proof of each behaviour

Scenario names refer to the deltas in `specs/`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `ui/import-flow/ImportErrorPanel.test.tsx`, `api/create-preview-transaction-import-action.test.ts`; against the real API `apps/e2e/src/specs/import.spec.ts` | 1.1–1.5 |
| B2 | `ui/ImportFlow.test.tsx`, `api/create-execute-transaction-import-action.test.ts`, `packages/adapters/backend-api/src/create-backend-api.test.ts` | 2.1–2.3 |
| B3 | `ui/ImportFlow.test.tsx`; against the real API `apps/e2e/src/specs/import.spec.ts` | 3.1–3.7 |
| B4 | `packages/surfaces/src/onboarding/ui/onboarding-screen/CategoriesStepWithImport.test.tsx`; against the real API `apps/e2e/src/specs/onboarding.spec.ts` | 4.1–4.3 |

"Real messages" means `NextIntlClientProvider` with the texts of `messages/en/transactions-import.json`, word for word, never a mock that returns keys. Tests and stories hold a copy, because the message files belong to the app.

## 1. The total of the errors (B1)

- [x] 1.1 Test of the preview action and of the execute action: `details.rowErrorCount` arrives as `rowErrorCount` next to `rowErrorList`; a value that is not a number is left out. Then `ImportActionError.rowErrorCount?: number` and `prepare-import-error-state.ts`.
- [x] 1.2 Messages in both locales, and in `TestMessages`:
  - en `rowErrorsShown`: `Showing the first {shownCount, number} of {totalCount, number} errors.`
  - uk `rowErrorsShown`: `Показано перші {shownCount, number} з {totalCount, plural, one {# помилки} other {# помилок}}.`
- [x] 1.3 Test of `ImportErrorPanel`: 50 errors with the count 60 show the text; 2 errors with the count 2, and a list without a count, do not. Then the text under the title "Row errors", above the list.
- [x] 1.4 Test of `ImportErrorPanel`: the list is in a region named "Row errors" that takes the focus (`design.md` 4). Then the `section`; the scroll styles move to it from the `ul`, and it gets a visible focus outline like the one of the dropzone.
- [x] 1.5 e2e in `import.spec.ts`: a file with 30 rows that have two wrong fields each shows 50 list items and "Showing the first 50 of 60 errors.". `details` has no type in the contract, so only this test sees the real answer.

## 2. The token (B2)

- [x] 2.1 `create-backend-api.test.ts`: `importExecute(file, 'token')` sends the multipart field `previewToken` next to the file, and `importPreview(file)` sends no such field. Then the port, with `previewToken: string` required, and the adapter.
- [x] 2.2 Test of the execute action: the token of the form data reaches `importExecute`; without a token, or with a file in its place, the answer is `VALIDATION_ERROR` and the API is not called. Then the action. Update the form data of its other tests and of `app-shell/src/server-actions/transactions-import.test.ts`.
- [x] 2.3 Test in `ImportFlow.test.tsx`: the form data of the import holds the token of the preview, and the one of the preview holds only the file. Then `use-import-flow.ts` and `use-import-step.ts`.

## 3. The out-of-date preview (B3)

- [x] 3.1 Messages in both locales, and in `TestMessages`:
  - en `outdatedPreviewTitle`: `The data changed after the preview, so nothing was imported.`
  - en `outdatedPreviewDescription`: `The preview now shows the current numbers. Check them before you import.`
  - uk `outdatedPreviewTitle`: `Дані змінилися після попереднього перегляду, тому нічого не імпортовано.`
  - uk `outdatedPreviewDescription`: `Тепер попередній перегляд показує актуальні дані. Перевірте їх перед імпортом.`
- [x] 3.2 `ImportFlow.test.tsx`, scenarios "The data changed after the preview" and "The user confirms the new preview": after `CONFLICT`, `previewAction` gets the same file, the new numbers and the message are shown, `onImported` was not called and `executeAction` ran once. The next click sends the token of the new preview. Then the hook, `OutdatedPreviewAlert` and its place in `ImportFlow` (`design.md` 1 and 3).
- [x] 3.3 Scenario "No new row is left": the button of the import is disabled.
- [x] 3.4 Scenario "The new preview fails", for an action that rejects and for `UNAUTHORIZED` (the message with the link to sign-in): the title is shown without the description, the old preview is gone, "Preview import" is offered.
- [x] 3.5 The step is one: with `prepareDeferred` hold the new preview; the controls stay disabled and `onPendingChange` was called with `true` only. After it, the calls are `[[true], [false]]`. A second click in between sends nothing.
- [x] 3.6 The message goes away: while the next import runs (hold it with `prepareDeferred`; scenario "The data changes again"), and when the file is removed or replaced.
- [x] 3.7 e2e in `import.spec.ts`: preview the sample file (six new rows); in a second page of the same context (`page.context().newPage()`) import a file with two of its rows through the UI; click "Import 6 transactions" on the first page. Expect the message, "New rows: 4" and "Duplicate rows: 2". Reload the list of March 2024 on the second page: it has two transactions. Then click "Import 4 transactions" and expect "Transactions imported: 4". Take the two rows from the sample file, do not write them again.

## 4. Onboarding (B4)

- [x] 4.1 In `CategoriesStepWithImport.test.tsx`, replace the mock of `next-intl` with `NextIntlClientProvider` and the real texts of `onboarding` and `transactionsImport`. The tests that exist keep their meaning; only the names they look for change.
- [x] 4.2 Test there: an import that answers `CONFLICT` shows the message and the new preview; "Use default categories" and "Skip for now" stay disabled until the new preview is shown; no "Import complete" is shown. The second click ends with the counts of the import.
- [x] 4.3 e2e in `onboarding.spec.ts`, scenario "The default categories are added after the preview", on one page: preview the sample file, which names "Salary", "Transport" and "Taxi" (all default categories), click "Use default categories", then "Import 6 transactions". Expect the message and a preview that names only "Groceries", "Freelance" and "Market"; look for the names inside the region "Import preview". Import again and expect "6 transactions imported".

## 5. Stories and visual QA

- [x] 5.1 The alias and the stub of the navigation (`design.md` 5).
- [x] 5.2 `ImportFlow.stories.tsx`, title `Features/ImportFlow`: `Default`, `RowErrorsBeyondTheList` (50 of 60), `OutdatedPreview`, `OutdatedPreviewFailed` and `OutdatedPreviewEmbedded` (variant `embedded`). Each reaches its state through a `play` function with actions given as `args`, and asserts the text of the state. Every story is green in both themes, with no axe rule turned off.
- [x] 5.3 Visual QA by `docs/ai/knowledge/visual-qa.md`: the import page and the categories step of onboarding, each with the 50 of 60 errors, with the message and its new preview, and with the message and a failed new preview; both locales, both themes, 1440×900 and Pixel 7. The page has no side overflow, and the focus outline of the list of errors is visible. If the running app cannot show the failed new preview, its story shows it instead; say so in the report.
- [x] 5.4 Stop the servers, and remove the containers and volumes you created.

## 6. Docs and archive

- [x] 6.1 `DEBT-02`, items 4 and 13: the verdict becomes `fixed (#344, #345): …` and says what the screen does. The status of the card stays.
- [x] 6.2 `docs/architecture/target-architecture.md` §5: the signature of `importExecute`.
- [x] 6.3 `packages/features/AGENTS.md`, the line of `transactions-import/`: the import sends the token of its preview, and a `CONFLICT` leads to a new preview in the same step.
- [x] 6.4 `apps/storybook/AGENTS.md`: the alias of the navigation and why it is there.
- [x] 6.5 Apply both deltas to `docs/specs/import-export/spec.md` and `docs/specs/onboarding/spec.md`.
- [x] 6.6 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-the-import-screen-shows-all/`.

## 7. Gates and PR body

- [x] 7.1 `pnpm turbo run test --filter=@supertool/features --force`, and the same for `@supertool/surfaces`, `@supertool/adapter-backend-api`, `@supertool/app-shell` and `@supertool/storybook`.
- [x] 7.2 `pnpm --filter @supertool/e2e test:e2e --build src/specs/import.spec.ts`, and the same for `src/specs/onboarding.spec.ts`.
- [x] 7.3 `pnpm gates` is green on the last commit of the branch.
- [x] 7.4 Hand over for the PR body, in the report of the phase: how each new test was seen to fail and why that was the right reason, the captures of 5.3, the last line of 7.3, and a true `Knowledge delta:` line.
