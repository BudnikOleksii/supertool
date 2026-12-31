# Tasks

Story: #437

Write each test before its code, run it, and keep the output of the failure and of the pass for the PR body (A1). The decisions are in `design.md`.

Files that change:

- `packages/shared/lib/src/i18n-navigation/request-action.ts` (new) and its test
- `packages/features/src/`: `transaction-form/ui/transaction-form/use-transaction-form.ts`, `recurring-transaction-form/ui/recurring-transaction-form/use-recurring-transaction-form.ts`, `categories-manage/ui/category-form/use-category-form.ts`, `profile/ui/profile-form/use-profile-form.ts`, and the tests of the four forms
- `packages/features/src/`: `recurring-transaction-manage/ui/recurring-transaction-row-actions/fetch-action-error-code.ts`, `bulk-delete/ui/bulk-delete-area/use-bulk-delete.ts` (use the shared helper)
- `apps/e2e/src/specs/{transactions,recurring-transaction-form,categories,settings}.spec.ts`
- docs: section 4

No change of the API and no new text: `errors.UNKNOWN` exists in the namespaces of the four forms in both locales.

## Proof of each behaviour

The unit tests are in `packages/features/src/`, the browser tests in `apps/e2e/src/specs/`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `transaction-form/ui/TransactionForm.test.tsx` (new and edited); `transactions.spec.ts` | 2.1, 3.1 |
| B2 | `recurring-transaction-form/ui/RecurringTransactionForm.test.tsx` (new and edited); `recurring-transaction-form.spec.ts` | 2.2, 3.2 |
| B3 | `categories-manage/ui/CategoryForm.test.tsx` (new and edited); `categories.spec.ts` | 2.3, 3.3 |
| B4 | `profile/ui/ProfileForm.test.tsx`; `settings.spec.ts` | 2.4, 3.4 |

Acceptance criteria: A1 is the tests of sections 2 and 3, A2 is 4.4.

## 1. The helper

- [ ] 1.1 `request-action.test.ts`: it returns the answer of the action, the same object; a `TypeError('Failed to fetch')` becomes `{ status: 'error', code: 'UNKNOWN' }`; two failures give two different objects; an error with the redirect digest of Next.js is thrown on, the same error, with the real `unstable_rethrow`. Write `requestAction`.
- [ ] 1.2 `fetch-action-error-code.ts` and `use-bulk-delete.ts` use the helper instead of their own copy. The existing tests of both slices stay unchanged and green.

## 2. The forms

Each test: the action rejects with `TypeError('Failed to fetch')`. The form shows the text of `UNKNOWN`, every typed value is still there and the submit button is enabled. A second submit calls the action again with the same values, and the old message is gone while it runs. When the second call rejects too, the message is shown again. Then wrap the call of the action in the hook with `requestAction`.

- [ ] 2.1 `TransactionForm.test.tsx`: a new and an edited transaction.
- [ ] 2.2 `RecurringTransactionForm.test.tsx`: a new and an edited rule.
- [ ] 2.3 `CategoryForm.test.tsx`: a new and an edited category; the list is not opened after the failure and is opened after a save that succeeds.
- [ ] 2.4 `ProfileForm.test.tsx`: changed names; "Your profile has been updated." is not shown after the failure.

## 3. The browser

Each test fills the form, calls `loseConnection` of `support/lost-connection.ts`, saves, and expects "Something went wrong. Please try again.", the typed values, the enabled button and the same address. After `restoreConnection` it saves again without typing anything.

- [ ] 3.1 `transactions.spec.ts`: a new transaction with an amount, a category and a note; the second save opens the list with exactly one such row. An edited transaction with a changed note; the second save shows the changed note in the list.
- [ ] 3.2 `recurring-transaction-form.spec.ts`: a new rule; the second save opens the list with one row. An edited rule with a changed amount; the second save shows the new amount.
- [ ] 3.3 `categories.spec.ts`: a new category; the second save shows it in the list.
- [ ] 3.4 `settings.spec.ts`: the first and the last name; the second save shows "Your profile has been updated.".
- [ ] 3.5 Run the four specs with `--build`. The existing tests that create and edit a transaction and a rule stay green: they prove that the redirect of a successful save still works. Visual QA (`docs/ai/knowledge/visual-qa.md`) of the message in the four forms, both themes, phone and desktop. No screen of the visual baselines changes.

## 4. Documents and gates

- [ ] 4.1 `docs/architecture/target-architecture.md` §9: a client component that calls an action takes `requestAction`; a rejected call, a defect of the server included, becomes the general message and does not reach the error boundary.
- [ ] 4.2 `packages/shared/lib/AGENTS.md` (the new file in `i18n-navigation/`) and `packages/features/AGENTS.md` (the rule "A request without an answer" names the helper).
- [ ] 4.3 Apply the delta to the four living specs and move this folder to the archive.
- [ ] 4.4 `pnpm gates` is green on the last commit.
