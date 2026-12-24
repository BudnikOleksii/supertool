# Tasks

Story: #225

Files that change:

- `packages/features/src/onboarding/ui/`: `CurrencyStep.tsx`, `CurrencyStep.test.tsx`, `categories-step/use-categories-step.ts`, `CategoriesStep.test.tsx`
- `packages/features/src/auth/ui/`: `SignInForm.tsx`, `SignInForm.test.tsx`, `SignUpForm.tsx`, `SignUpForm.test.tsx`
- `docs/specs/onboarding/spec.md`, `docs/specs/auth/spec.md`, `docs/modernization/tasks/DEBT-06-design-system-a11y.md`, `docs/modernization/workstreams/ws4-sdd.md`, and this folder

Write the tests of a section first and run them against the unchanged code: each is marked **fails on `main`** or **regression guard**. A guard is seen to fail once, after the implementation, with the named deliberate break; then undo the break and never commit it. Keep the results for the PR body. The existing tests keep their assertions.

"Held" means that the second request is a `prepareDeferred` promise (`ui/test-support/`). Wait until the button is disabled, then assert that the old message is absent, and only then resolve the promise.

## 1. Currency step

- [ ] 1.1 Test: after a failed request, the user submits again and the second request is held: no alert is shown and "Continue" is disabled. **Fails on `main`.**
- [ ] 1.2 Test: the first request fails with `UNAUTHORIZED`, the second with `UNKNOWN`: the message of the second is shown, and "Continue" is enabled again. **Regression guard**; break: show the message of the first failure only.
- [ ] 1.3 In `CurrencyStep.tsx`, set the state back to `idle` in the submit handler of the form, before `handleSubmit`, as `ChangePasswordForm` does. The reset is outside `startTransition`.

## 2. Categories step

- [ ] 2.1 Test (`it.each`): one action fails, then an action is started and its request is held: no alert is shown and both "Use default categories" and "Skip for now" are disabled. Cover the four pairs of "Use default categories" and "Skip for now" as first and second action. "Continue" uses the handler of "Skip for now". **Fails on `main`.**
- [ ] 2.2 Test (`it.each` over the two actions): the first request fails with `UNAUTHORIZED`, the second with `UNKNOWN`: the message of the second is shown, and the action is enabled again. **Regression guard**; break: as in 1.2.
- [ ] 2.3 In `use-categories-step.ts`, move `setErrorCode(null)` out of `startTransition`, to the line before it, in `handleAssignDefaults` and in `handleComplete`.

## 3. Sign-in form

- [ ] 3.1 Test: after "Invalid email or password", type a text that is not an email. The message is still there. Submit: "Please enter a valid email address" is shown, the old message is gone, and `signIn` was called once only. **Fails on `main`.**
- [ ] 3.2 Test: after a failed request, submit valid values again with the second request held: the old message is gone and the button is disabled. **Regression guard**; break: remove the reset.
- [ ] 3.3 Test: the first request fails with `INVALID_EMAIL_OR_PASSWORD`, the second with `TOO_MANY_REQUESTS`: only the message of the second is shown, and the button is enabled again. **Regression guard**; break: as in 1.2.
- [ ] 3.4 In `SignInForm.tsx`, clear the message in the submit handler of the form, before `handleSubmit`, and remove the reset from its callback. Use the shape of `ChangePasswordForm` (`handleFormSubmit`).

## 4. Sign-up form

- [ ] 4.1 The test of 3.1 for this form, with "An account with this email already exists" as the old message and `signUp` as the request. **Fails on `main`.**
- [ ] 4.2 The test of 3.2 for this form. **Regression guard**; same break.
- [ ] 4.3 The test of 3.3 for this form, with `USER_ALREADY_EXISTS` first and `UNKNOWN` second. **Regression guard**; same break.
- [ ] 4.4 Change `SignUpForm.tsx` as in 3.4.

## 5. Visual QA

Follow `docs/ai/knowledge/visual-qa.md`. Captures are evidence for the PR and are not committed.

- [ ] 5.1 For each of the four forms, in both themes, desktop and mobile: the message after a failed request, and the same form right after the next submit. For the sign-in and the sign-up form the next submit has an email that is not valid; for the onboarding steps its request is still open. Make a request fail or wait in the browser (`playwright-cli` request routing). The onboarding steps need an account that has not finished onboarding.
- [ ] 5.2 Stop the servers and remove the containers and volumes you started.

## 6. Docs and archive

- [ ] 6.1 `DEBT-06`, rows 20 and 22: the verdict becomes "done in #225: …", with one clause on what changed.
- [ ] 6.2 `ws4-sdd.md`, backlog row 16: add `**Done:** #225.`, as in row 15.
- [ ] 6.3 Apply the deltas: append the added requirement to `docs/specs/onboarding/spec.md`, and replace the requirement of the same name in `docs/specs/auth/spec.md`.
- [ ] 6.4 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-form-message-goes-away/`.

## 7. Gates and PR body

- [ ] 7.1 `pnpm turbo run test --filter=@supertool/features --force`
- [ ] 7.2 `git diff origin/main --stat` lists only the files named at the top: nothing under `apps/e2e/baselines/` and no raised `lint:arch` limit.
- [ ] 7.3 `pnpm gates` is green on the last commit of the branch. Keep its last line for the PR body.
- [ ] 7.4 PR body notes: every test with its mark, and for each guard the break and the failure it gave; the visual QA evidence; the last line of 7.3; a true `Knowledge delta:` line.
