# Tasks

Story: #388

Files that change:

- `packages/features/src/transactions-import/ui/import-flow/use-import-flow.ts`: the only code file
- `packages/features/src/transactions-import/ui/ImportFlow.test.tsx`
- `packages/surfaces/src/onboarding/ui/onboarding-screen/CategoriesStepWithImport.test.tsx` (test only)
- docs: section 3

No text, style, action or API changes, so no message file and no e2e spec changes.

## Proof of each behaviour

Scenario names refer to the deltas in `specs/`.

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` | 1.1 |
| B2 | `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` | 1.2 |
| B3 | `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` | 1.3, 1.4 |
| B4 | `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` | 1.1, 1.2, 1.4 |
| B5 | `packages/surfaces/src/onboarding/ui/onboarding-screen/CategoriesStepWithImport.test.tsx` | 2.1 |

Rules for every test of sections 1 and 2:

- Hold the new request with `prepareDeferred`. Wait for the text of the running button ("Analyzing file…" or "Importing…"), then check that `screen.queryByRole('alert')` is null, and only then answer the request.
- Where the new request fails too, use another code than the first time (first `UNAUTHORIZED`, then `UNKNOWN`). After the answer, the texts of all alerts are exactly the one of the new failure, so that an old message cannot pass for the new one.

## 1. The import flow (B1 to B4)

- [ ] 1.1 Scenarios "The preview is started again" and "The new request fails too", for the preview: a failed preview, then "Preview import" again. No message while it runs; after it fails, its own message. The test fails on the current code. Then in `use-import-flow.ts` let `hideOutdatedMessage` remove all three messages (`previewError`, `executeError`, `isPreviewOutdated`) and keep `preview`; give it a name that says so. Both handlers call it before `runStep`, as today, so that the update is not part of the transition.
- [ ] 1.2 Scenarios "The import is started again" and "The new request fails too", for the import: a failed import, then "Import 2 transactions" again. While it runs there is no message, and "Import preview" and "New rows: 2" are still shown; after it fails, its own message under the preview.
- [ ] 1.3 Scenario "A new preview after a failed import": a failed import, then another file and "Preview import". No message while the preview runs. The screen offers "Preview import" only after the file is replaced or removed, and that already removes the message, so this test passes on the current code too. It keeps the behaviour; say so in the report instead of looking for a way to make it fail.
- [ ] 1.4 Scenario "The next import finds its preview out of date": a failed import, then an import that answers `CONFLICT`, with the new preview held (`waitForNewPreviewRequest`). No message while the new preview runs. When it fails, the alerts are exactly the title of the out-of-date message and the error of the new preview.
- [ ] 1.5 A2: the tests of `ImportFlow.test.tsx` that exist, above all "the message about an out-of-date preview" and "the new preview fails", are green without a change to them.

## 2. Onboarding (B5)

- [ ] 2.1 Test in `CategoriesStepWithImport.test.tsx`, scenario "The preview or the import of a file is started again": one case for a failed preview and one for a failed import. No message while the next request runs, and the message of the new failure after it. No code changes for it. Section 1 is done by then, so see both cases fail on the old hook in a scratch worktree (`phase-rules.md`, "Old or broken code runs only in a scratch worktree"). `SessionExpiredMessage` is mocked there: its text is "session expired".

## 3. Docs and archive

- [ ] 3.1 `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, item 28 (A3): the verdict becomes `done in #388: the flow removes the message before the next request starts, on the import page and in the onboarding`. The status of the card and the other items stay.
- [ ] 3.2 Apply both deltas to `docs/specs/import-export/spec.md` and `docs/specs/onboarding/spec.md`.
- [ ] 3.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-the-import-removes-an-old/`.

## 4. Gates

- [ ] 4.1 `pnpm turbo run test --filter=@supertool/features --force`, and the same for `@supertool/surfaces`.
- [ ] 4.2 `pnpm gates` is green on the last commit of the branch (A4).
