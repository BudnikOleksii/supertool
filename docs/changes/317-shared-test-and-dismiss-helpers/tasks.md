# Tasks

Story: #317

No behaviour change

Both helpers move as they are: same name, same signature, same body. No dependency changes: `features` and `money-tracker` already list `@supertool/port-fakes` (dev) and `@supertool/lib`.

## Proof of each behaviour

| Behaviour | Test file | What shows it |
|---|---|---|
| B1 | `packages/port-fakes/src/prepare-deferred.test.ts` (new) | step 1.1; the eleven test files of steps 1.3 and 1.4 import the helper from its new home and pass |
| B2 | `packages/shared/lib/src/action-state/use-dismissible-state.test.ts` (new) | step 2.1; the tests of the three forms (B4) run the hook through its new import |
| B3 | the eleven test files of steps 1.3 and 1.4, and the tests of the three forms (B4) | they pass after their copies are deleted. No test can show that a copy is absent, so the `git grep` of step 3.1 adds that |
| B4 | `packages/features/src/profile/ui/ProfileForm.test.tsx`, `packages/features/src/transaction-form/ui/TransactionForm.test.tsx`, `packages/features/src/categories-manage/ui/CategoryForm.test.tsx` | the existing tests of a new submit after an answer: the message goes away while the next request runs, a field error replaces it, and the next message is shown, also when it is the same. Only the import of `prepareDeferred` changes in these files |

All of them run in the CI job `test`.

## 1. `prepareDeferred` (B1, B3)

- [ ] 1.1 Write `packages/port-fakes/src/prepare-deferred.test.ts`: the promise is still pending before `resolve` is called, and it resolves with the given value after. See it fail, because the module does not exist.
- [ ] 1.2 Add `packages/port-fakes/src/prepare-deferred.ts` with the content of one of the six identical copies. It imports nothing, vitest included.
- [ ] 1.3 In `packages/features/src`, import it from `@supertool/port-fakes/src/prepare-deferred` in the ten test files, and delete the six `ui/test-support/prepare-deferred.ts` (`auth`, `categories-manage`, `onboarding`, `profile`, `transaction-delete`, `transaction-form`):
  - `auth/ui/{ChangePasswordForm,SignInForm,SignUpForm}.test.tsx`
  - `categories-manage/ui/CategoryForm.test.tsx`, `categories-manage/ui/category-list/DeleteCategoryDialog.test.tsx`
  - `onboarding/ui/{CategoriesStep,CurrencyStep}.test.tsx`
  - `profile/ui/ProfileForm.test.tsx`
  - `transaction-delete/ui/TransactionRowActions.test.tsx`
  - `transaction-form/ui/TransactionForm.test.tsx`
- [ ] 1.4 In `apps/money-tracker/src/app/[locale]/onboarding/CategoriesStepWithImport.test.tsx`, use the same import and delete the local `Deferred`, `noop` and `prepareDeferred`.

## 2. `useDismissibleState` (B2, B3, B4)

- [ ] 2.1 Write `packages/shared/lib/src/action-state/use-dismissible-state.test.ts` with `renderHook`, and see it fail, because the module does not exist:
  - a state that was not dismissed is the visible state;
  - after `dismissMessage()` the visible state is `INITIAL_ACTION_STATE`, also after a render with the same state object. Cover an error and a success;
  - the next answer is visible again, both another error and a new object with the same code and message as the dismissed one;
  - that next answer can be dismissed too.
- [ ] 2.2 Add `packages/shared/lib/src/action-state/use-dismissible-state.ts` with the content of one of the three identical copies. It keeps comparing by identity: a comparison by content would hide a repeated answer.
- [ ] 2.3 Import it from `@supertool/lib/src/action-state/use-dismissible-state` in the three hooks, delete the local copy and the `useState` import that nothing else uses there:
  - `packages/features/src/profile/ui/profile-form/use-profile-form.ts`
  - `packages/features/src/transaction-form/ui/transaction-form/use-transaction-form.ts`
  - `packages/features/src/categories-manage/ui/category-form/use-category-form.ts`

## 3. One definition, and the docs

- [ ] 3.1 `git grep -nE "const (prepareDeferred|useDismissibleState) ="` prints exactly two lines, one per helper. `git grep -n "interface Deferred" -- '*.ts' '*.tsx'` prints one. Quote the commands and their output in the PR body.
- [ ] 3.2 `packages/port-fakes/AGENTS.md`: the package also holds `src/prepare-deferred.ts`, for a request that a test keeps pending. The first sentence no longer says that it has fakes only.
- [ ] 3.3 `packages/shared/lib/AGENTS.md`: `use-dismissible-state.ts` in the `action-state` entry, with the comparison by identity.
- [ ] 3.4 Name the wider content of `port-fakes` where the package is described: its line in the workspace map of the root `AGENTS.md`, the package tree of `docs/architecture/target-architecture.md` §1, and `description` in `packages/port-fakes/package.json`. A few words each.
- [ ] 3.5 `packages/features/AGENTS.md`, "Rules": a test that holds a request pending takes `prepareDeferred` from `port-fakes`, and a form that hides an old message takes `useDismissibleState` from `lib`, so a new slice does not copy them.

## 4. Gates and archive

- [ ] 4.1 `pnpm turbo run test --filter=@supertool/port-fakes --filter=@supertool/lib --filter=@supertool/features --filter=@supertool/money-tracker --force`
- [ ] 4.2 The diff of the existing test files holds only the imports and the deleted copy: no test is removed, skipped or loosened.
- [ ] 4.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-shared-test-and-dismiss-helpers/`. There is no delta to apply.
- [ ] 4.4 Notes for the PR body: the output of 3.1 and a true `Knowledge delta:` line that names the files of 3.2 to 3.5.
- [ ] 4.5 `pnpm gates` is green in the last commit of the branch.
