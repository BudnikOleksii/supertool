# Tasks

Story: #300

Files that change:

- `packages/features/src/categories-manage/ui/`: `category-list/use-delete-category.ts`, `category-list/DeleteCategoryDialog.test.tsx`, and the new `test-support/prepare-deferred.ts`
- `docs/specs/categories/spec.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, and this folder

Proof of each behaviour, all in `packages/features/src/categories-manage/ui/category-list/DeleteCategoryDialog.test.tsx`:

| Behaviour | Test | Mark |
| --- | --- | --- |
| B1, plain confirmation | 1.2, the old message is gone while the second request is open | fails on `main` |
| B1, step with targets | 1.3, the same after rejected targets | fails on `main` |
| B2 | 1.4 (plain confirmation) and 1.5 (step with targets), only the message of the second failure is shown | regression guard |
| B3 | 1.5, the targets stay after each of two failures; the existing "says that the chosen targets were rejected and keeps them after a 422" | regression guard |
| B4 | the existing "blocks deletion until a subcategory target is chosen instead of defaulting to top level" and "requires a transaction target after a 422 instead of resubmitting an empty body" | regression guard |

## 1. The dialog

- [x] 1.1 Add `ui/test-support/prepare-deferred.ts`, the same helper as in `transaction-delete/ui/test-support/`. A slice does not import another slice, so it gets its own copy. Use it in the existing test "cannot be cancelled, so its end never reaches the dialog of another category" too, instead of its own promise.
- [x] 1.2 Test (B1, plain): `LEAF`, the first request fails with `INTERNAL_ERROR`; wait for its message and until "Delete" is enabled. Confirm again with the second request held by `prepareDeferred`. Wait until "Delete" is disabled, then assert that the dialog is open and has no alert, and only then resolve the promise, inside `act`. Run it against the unchanged hook and keep the failure for the PR body. **Fails on `main`.**
- [x] 1.3 Test (B1, targets): `PARENT` with both targets chosen, the first request fails with `UNPROCESSABLE_ENTITY`; the rest as in 1.2. While the second request is open, also assert that both chosen targets are still shown. **Fails on `main`**, on the alert.
- [x] 1.4 Test (B2, plain): `LEAF`, the first request fails with `UNAUTHORIZED`, the second with `INTERNAL_ERROR`: the only alert has the message of the second, and the dialog is open. **Regression guard.**
- [x] 1.5 Test (B2 and B3, targets): `PARENT` with both targets chosen, the first request fails with `UNPROCESSABLE_ENTITY`, the second with `INTERNAL_ERROR`: the only alert has the message of the second, both targets are shown after each failure, and the second call of the action has the same targets as the first. **Regression guard.**
- [x] 1.6 In `runDelete` of `use-delete-category.ts`, call `updateDialogState({ errorCode: null })` on the line before `startTransition`. Inside the transition React would show the reset only when the request ends. `runDelete` is the one place that sends a request, for both steps, so a confirmation without a needed target still only sets its own message.
- [x] 1.7 See each regression guard fail once with a deliberate break, in a scratch worktree as `phase-rules.md` describes: for 1.4 and 1.5, a second failure that sets no message; for B3, a failure that empties the targets; for B4, `getDeletePayload` without the check for a missing target.

## 2. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`. Captures are evidence for the PR and are not committed.

- [x] 2.1 In both themes, desktop and mobile: the dialog after a failed request, and the same dialog right after the next confirmation, while its request is open. Do it for both steps:
  - plain: open the dialog of a category without linked items, delete that category in a second page, then confirm: "This category no longer exists.";
  - targets: open the dialog of a category with a subcategory, choose another main category for the subcategories, delete that target in a second page, then confirm: "The items cannot be moved this way. …".

  Do not abort the request in the browser: the action then rejects and gives no message. For the second state, hold the next `POST` of the page in the browser.
- [x] 2.2 Stop the servers and remove the containers and volumes you started.

## 3. Docs and archive

- [x] 3.1 `DEBT-06`, row 24: the verdict becomes "done in #300: the dialog clears the message before the next request starts".
- [x] 3.2 Apply the delta: replace the requirement of the same name in `docs/specs/categories/spec.md`.
- [x] 3.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-category-delete-dialog-clear-message/`.

## 4. Gates and PR body

- [x] 4.1 `pnpm turbo run test --filter=@supertool/features --force`
- [x] 4.2 `git diff origin/main --stat` lists only the files named at the top: nothing under `apps/e2e/baselines/` and no raised `lint:arch` limit.
- [x] 4.3 `pnpm gates` is green on the last commit of the branch.
- [x] 4.4 PR body notes: every test of the table with its mark, the failures of 1.2 and 1.3 on the old code, the breaks of 1.7 and their failures; the visual QA evidence; the last line of 4.3; a true `Knowledge delta:` line.
