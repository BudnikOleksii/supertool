# Tasks

Story: #295

Files that change:

- `packages/features/src/transaction-delete/ui/`: `transaction-row-actions/use-delete-transaction.ts`, `TransactionRowActions.test.tsx`, and the new `test-support/prepare-deferred.ts`
- `docs/specs/transactions/spec.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, and this folder

Proof of each behaviour, both in `packages/features/src/transaction-delete/ui/TransactionRowActions.test.tsx`:

| Behaviour | Test | Mark |
| --- | --- | --- |
| B1 | 1.2, the old message is gone while the second request is open | fails on `main` |
| B2 | 1.3, the message of the second failure is shown | regression guard |

## 1. The dialog

- [x] 1.1 Add `ui/test-support/prepare-deferred.ts`, the same helper as in `onboarding/ui/test-support/`. A slice does not import another slice, so it gets its own copy.
- [x] 1.2 Test (B1): the first request fails with `NOT_FOUND`; wait for its message and until "Yes, delete" is enabled. Confirm again with the second request held by `prepareDeferred`. Wait until "Yes, delete" is disabled, then assert that the dialog is open and has no alert, and only then resolve the promise, inside `act`. Run it against the unchanged hook and keep the failure for the PR body. **Fails on `main`.**
- [x] 1.3 Test (B2): the first request fails with `UNAUTHORIZED`, the second with `NOT_FOUND`: the only alert has the message of the second, the dialog is open and "Yes, delete" is enabled again. **Regression guard**: it passes on `main`. After 1.4, see it fail once with a deliberate break (show the message of the first failure only) in a scratch worktree, as `phase-rules.md` describes.
- [x] 1.4 In `handleConfirm` of `use-delete-transaction.ts`, call `setErrorCode(null)` on the line before `startTransition`. Inside the transition React would show the reset only when the request ends. `useCategoriesStep` of `onboarding` does the same.

## 2. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`. Captures are evidence for the PR and are not committed.

- [x] 2.1 In both themes, desktop and mobile: the dialog after a failed request, and the same dialog right after the next confirmation, while its request is open. For the failure, open the dialog, delete the same transaction in a second browser session, then confirm: the action answers `NOT_FOUND`. Do not abort the request in the browser: the action then rejects and gives no message. For the second state, hold the next `POST` of the page in the browser.
- [x] 2.2 Stop the servers and remove the containers and volumes you started.

## 3. Docs and archive

- [x] 3.1 `DEBT-06`, row 23: the verdict becomes "done in #295: the dialog clears the message before the next request starts".
- [x] 3.2 Apply the delta: replace the requirement of the same name in `docs/specs/transactions/spec.md`.
- [x] 3.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-delete-dialog-clears-old-message/`.

## 4. Gates and PR body

- [x] 4.1 `pnpm turbo run test --filter=@supertool/features --force`
- [x] 4.2 `git diff origin/main --stat` lists only the files named at the top: nothing under `apps/e2e/baselines/` and no raised `lint:arch` limit.
- [x] 4.3 `pnpm gates` is green on the last commit of the branch.
- [ ] 4.4 PR body notes: both tests with their mark, the failure of 1.2 on the old code, the break of 1.3 and its failure; the visual QA evidence; the last line of 4.3; a true `Knowledge delta:` line.
