# Tasks

Story: #301

Files that change:

- `packages/features/src/profile/ui/`: `profile-form/use-profile-form.ts`, `ProfileForm.tsx`, `ProfileForm.test.tsx`, and the new `test-support/prepare-deferred.ts`
- `packages/features/src/transaction-form/ui/`: `transaction-form/use-transaction-form.ts`, `TransactionForm.tsx`, `TransactionForm.test.tsx`, and the new `test-support/prepare-deferred.ts`
- `packages/features/src/categories-manage/ui/`: `category-form/use-category-form.ts`, `CategoryForm.tsx`, `CategoryForm.test.tsx`
- `docs/specs/{settings,transactions,categories}/spec.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, and this folder

Proof of each behaviour. The test files are `ProfileForm.test.tsx`, `TransactionForm.test.tsx` and `CategoryForm.test.tsx`, in the directories above:

| Behaviour | Profile | Transaction | Category | Mark |
| --- | --- | --- | --- | --- |
| B1, the message is gone while the second request is open | 1.2, after an error and after a success | 2.2 | 3.1 | fails on `main` |
| B2, a field error replaces the message, no request | 1.3, after an error and after a success | 2.3 | 3.2 | fails on `main` |
| B3, the message of the next failure is shown, also the same one | 1.4 | 2.4 | 3.3 | regression guard |
| B4, the typed values stay after a failed request | 1.5 | 2.4, and the existing "shows … and keeps the values" | 3.3, and the existing "shows the message of a rejected save and stays on the form" | regression guard |

Rules for all these tests:

- Write the tests of a section first and run them against the unchanged code. Keep the failures for the PR body.
- "Held" means that the second request is a `prepareDeferred` promise. Wait until the submit button is disabled, then assert that the old message is absent, and only then resolve the promise, inside `act`.
- After the first request, wait until the submit button is enabled before the next submit.
- Every request gets its own result object (`mockResolvedValueOnce` with a new literal), see `design.md`.
- `FieldError` has the role `alert` too, so B2 looks for the messages by their text.
- After the first submit the form checks a field on every change, so in B2 the field error can show before the submit. The old message goes away with the submit, not with the typing.

## 1. Profile form

- [ ] 1.1 Add `ui/test-support/prepare-deferred.ts`, the same helper as in `categories-manage/ui/test-support/`. A slice does not import another slice, so it gets its own copy.
- [ ] 1.2 Test (B1, `it.each`): the first request ends with an error, or with a success; the second is held: neither the old message nor any other alert is shown. **Fails on `main`.**
- [ ] 1.3 Test (B2, `it.each`): after an error, or after "Your profile has been updated.", clear the first name; the old message is still there. Submit: the old message is gone, "Enter your first name." is shown, and `updateProfile` was called once only. **Fails on `main`.**
- [ ] 1.4 Test (B3, `it.each`): the first request fails, the second fails with another code, or with the same code: after the second request has ended, the only alert has the message of the second. **Regression guard.**
- [ ] 1.5 Test (B4): type another first and last name; the request fails: both fields keep the typed values. **Regression guard.**
- [ ] 1.6 In `use-profile-form.ts` and `ProfileForm.tsx`, dismiss the shown result in the submit handler of the form, before `handleSubmit`, as `design.md` describes. `ChangePasswordForm.tsx` has the shape of the handler.

## 2. Transaction form

- [ ] 2.1 Add `ui/test-support/prepare-deferred.ts`, as in 1.1.
- [ ] 2.2 Test (B1), edit form: the first request fails, the second is held: no alert is shown. **Fails on `main`.**
- [ ] 2.3 Test (B2), edit form: after a failed request clear the amount; the old message is still there. Submit: the old message is gone, "Enter a positive amount." is shown, and `updateAction` was called once only. **Fails on `main`.**
- [ ] 2.4 Test (B3 and B4, `it.each` as in 1.4), edit form with a changed note: the only alert has the message of the second failure, the note keeps the typed value, and both calls got it. **Regression guard.**
- [ ] 2.5 Change `use-transaction-form.ts` and `TransactionForm.tsx` as in 1.6. The new, the copy and the edit form share this code.

## 3. Category form

- [ ] 3.1 Test (B1), new category: the first request fails with `CONFLICT`, the second is held: no alert is shown. **Fails on `main`.**
- [ ] 3.2 Test (B2), new category: after a failed request clear the name; the old message is still there. Submit: the old message is gone, "Enter a category name." is shown, and `createAction` was called once only. **Fails on `main`.**
- [ ] 3.3 Test (B3 and B4, `it.each` as in 1.4), new category: the only alert has the message of the second failure, the name keeps the typed value, and both calls got it. **Regression guard.**
- [ ] 3.4 Change `use-category-form.ts` and `CategoryForm.tsx` as in 1.6. The effect that calls `onSuccess` keeps reading the raw state.

## 4. The regression guards can fail

- [ ] 4.1 See each guard fail once with a deliberate break, in a scratch worktree as `phase-rules.md` describes. For B3: a dismissal that is never taken back, so no later message shows. For B4: a failed request that resets the fields.

## 5. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`. Captures are evidence for the PR and are not committed.

- [ ] 5.1 In both themes, desktop and mobile, for each of the three forms: after a failed request; right after the next submit, while its request is open; and after a submit with a field error. For the profile form also the same after "Your profile has been updated.". Ways to get a real failure:
  - profile: delete the session cookies of the browser after the page has loaded, then save;
  - transaction: open the edit form, delete that transaction in a second page, then save;
  - category: create a category with a name that exists in the same place.

  Do not abort the request in the browser: the action then rejects and gives no message. For the open request, hold the next `POST` of the page in the browser.
- [ ] 5.2 Stop the servers and remove the containers and volumes you started.

## 6. Docs and archive

- [ ] 6.1 `DEBT-06`, row 25: the verdict becomes "done in #301: the three forms clear the message on every submit, before the fields are checked".
- [ ] 6.2 Apply the deltas: replace the requirement of the same name in `docs/specs/settings/spec.md`, `docs/specs/transactions/spec.md` and `docs/specs/categories/spec.md`.
- [ ] 6.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-clear-old-form-message/`.

## 7. Gates and PR body

- [ ] 7.1 `pnpm turbo run test --filter=@supertool/features --force`
- [ ] 7.2 `git diff origin/main --stat` lists only the files named at the top: nothing under `apps/e2e/baselines/` and no raised `lint:arch` limit.
- [ ] 7.3 `pnpm gates` is green on the last commit of the branch.
- [ ] 7.4 PR body notes: every test of the table with its mark, the failures of the B1 and B2 tests on the old code, the breaks of 4.1 and their failures; the visual QA evidence; the last line of 7.3; a true `Knowledge delta:` line.
