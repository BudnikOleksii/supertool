# Tasks

Story: #419

Files that change:

- `packages/features/src/transactions-export/ui/ExportMenu.tsx`, `ui/export-menu/use-export-menu.ts`
- `packages/features/src/categories-manage/ui/CategoryForm.tsx`, `ui/category-form/use-category-form.ts`
- `packages/features/src/delete-account/ui/delete-account-section/use-delete-account.ts`
- `packages/shared/ui/src/button/Button.module.scss`, `apps/storybook/vitest.config.mts`
- `packages/features/src/recurring-transaction-form/ui/recurring-transaction-form/{ScheduleFields.tsx,use-recurring-transaction-form.ts}`, `ui/RecurringTransactionForm.tsx`
- `packages/features/src/transactions-import/ui/ImportFlow.tsx`, `ui/import-flow/use-import-flow.ts`
- the tests below, `docs/modernization/tasks/DEBT-05-frontend-ux-edges.md`, the `AGENTS.md` of `packages/features` and `apps/storybook`, the living specs

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1, the focus after a file | `packages/features/src/transactions-export/ui/ExportMenu.test.tsx`, and in a real browser `apps/e2e/src/specs/export.spec.ts` |
| B1, the focus after an error, and a focus that the user moved | `packages/features/src/transactions-export/ui/ExportMenu.test.tsx` |
| B2 | `packages/features/src/categories-manage/ui/CategoryForm.test.tsx` |
| B3 | `packages/features/src/delete-account/ui/DeleteAccountSection.test.tsx` |
| B4, every variant, both themes, `disabled` and `aria-disabled` | `apps/storybook/src/browser-tests/disabled-button.test.tsx` (CI job `storybook`) |
| B5 | `packages/features/src/recurring-transaction-form/ui/RecurringTransactionForm.test.tsx`, and with real keys `apps/e2e/src/specs/recurring-transaction-form.spec.ts` |
| B6 | `packages/surfaces/src/onboarding/ui/onboarding-screen/CategoriesStepWithImport.test.tsx` (the step with the real import), and `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` |

## Steps

Run each new test before its code change and keep the failure for the pull request (A1). These cases hold on `main` already and get a test only; the pull request names them: a click outside the delete dialog (an alert dialog ignores it), the variant `link` of a disabled button, an end date that is cleared at once, a focus that the user moved during an export, the same type chosen again, and a chosen parent that leaves the list.

- [ ] 1. B1. Tests in `ExportMenu.test.tsx` with a held export (`prepareDeferred`): the focus is on "Export" after a file and after an error; a focus on another button stays. jsdom may keep the focus on a disabled button, so blur it as `use-focus-after-pending.test.tsx` does. Then `useFocusAfterPending(isPending)` of `@supertool/lib` in `useExportMenu`, its ref on the `Button`.
- [ ] 2. B1. A case in `export.spec.ts`: open the menu and choose CSV with the keyboard; after the download the button "Export" has the focus.
- [ ] 3. B2. In `CategoryForm.test.tsx`, replace the case "says that the parent is unknown after a change of the type, and still sends it", which describes the defect: after the change the parent field shows its placeholder and the save sends `parentId: ''`. Add the return to the old type and the same type chosen again. Then a `handleTypeChange` in `useCategoryForm`: a type that differs from the current one sets `parentId` to `''`. The replaced case was the only one for "Unknown category" in the parent field, so add one that holds on `main` already: choose "Food", render the form again with a `categoryList` without it; the field shows "Unknown category" and the save sends `parentId: 'food'`. In one more case, a change of the type after that removes this parent too.
- [ ] 4. B3. Tests in `DeleteAccountSection.test.tsx` with a held delete: Escape, and a click on the backdrop, leave the dialog open; when the delete then fails, the dialog shows the message; after that Escape closes it. Then `handleOpenChange` of `useDeleteAccount` ignores a change while `isPending`.
- [ ] 5. B4. The browser project in `apps/storybook/vitest.config.mts` and `disabled-button.test.tsx` (`design.md`): for each theme and variant, a `disabled` and an `aria-disabled` button keep `color`, `background-color` and `border-color` under the pointer and while the mouse is down. As a check of the test itself, an enabled button changes them on hover in every variant except `link`. Then the condition in `Button.module.scss`.
- [ ] 6. B5. Test in `RecurringTransactionForm.test.tsx`: a half-typed end date with its message after a save; `badInput` becomes false and a `keyUp` follows; the message is gone and nothing was sent. One more case: a wrong end date changed to `''` at once. Then the check on `keyup` (`design.md`).
- [ ] 7. B5. Cases in `recurring-transaction-form.spec.ts` with real keys, each after a save that shows the message: an end date before the start, cleared part by part with Backspace, and an end date with only a day, cleared with Backspace. The message is gone and the focus is still in the field. Then try once in a headed Chromium: an end date with only a day and its message, cleared with "Clear" in the date picker. When the message stays, run the check on `onInput` as well (`design.md`). When it cannot be tried, or the message still stays, say so in the report.
- [ ] 8. B6. Tests in `CategoriesStepWithImport.test.tsx`: after a failed preview and after a failed import, a click on "Use default categories" with a held request removes the message, the file and the preview stay, and a new failure is the only message; "Skip for now" removes it too. In `ImportFlow.test.tsx`: `disabled` that becomes true removes the message and keeps the preview, also the message of an out-of-date preview; a message that is set while `disabled` stays true is shown. A refused file (wrong type, empty, too large) is no failed request, and its message stays. Then the change in `use-import-flow.ts` (`design.md`).
- [ ] 9. Mark the rows 30, 31, 34 and 36 of `DEBT-05-frontend-ux-edges.md` as done, in the form of its other done rows: the story, what changed, the test (A2).
- [ ] 10. Knowledge delta: `packages/features/AGENTS.md` (the export uses `useFocusAfterPending`; the end date checks itself on `keyup`; `ImportFlow` drops its messages when the host disables it) and `apps/storybook/AGENTS.md` (the browser project and what belongs in it; the first paragraph says that the package "holds stories only": correct it).
- [ ] 11. Run the two changed e2e specs one by one (`apps/e2e/AGENTS.md`). No file in `apps/e2e/baselines/` changes: no colour of a button at rest changes (A3).
- [ ] 12. Apply the six deltas to the living specs and move this folder to `docs/changes/archive/<YYYY-MM-DD>-six-small-defects-of-forms/`.
- [ ] 13. `pnpm turbo run test --filter=@supertool/features --filter=@supertool/surfaces --filter=@supertool/storybook --filter=@supertool/ui --force`.
- [ ] 14. `pnpm gates` is green in the last commit of the branch (A4).
