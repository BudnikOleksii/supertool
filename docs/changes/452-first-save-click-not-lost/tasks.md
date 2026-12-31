# Tasks

Story: #452

Files that change:

- `packages/features/src/transaction-form/ui/`: `TransactionForm.tsx`, `TransactionForm.test.tsx`
- `apps/e2e/src/specs/`: `transactions.spec.ts`, `recurring-transaction-form.spec.ts`, and a helper in `apps/e2e/src/support/` that both use
- `packages/features/AGENTS.md`, `docs/specs/transactions/spec.md`, and this folder

Nothing changes in the code of `recurring-transaction-form/`, in `packages/shared/ui/`, in the messages and in `apps/e2e/baselines/`.

## Proof of each item

| Item | Proof |
|---|---|
| B1 | `transactions.spec.ts` (1.2), `recurring-transaction-form.spec.ts` (3.1) |
| B2 | `transactions.spec.ts` (1.3), `recurring-transaction-form.spec.ts` (3.2) |
| B3 | the rows B1 and B2: each test runs for the new and for the edit form |
| B4 | transactions: `TransactionForm.test.tsx` (2.2), `transactions.spec.ts` (1.4). Recurring: today leaving a field shows no message, and that stays: `RecurringTransactionForm.test.tsx`, "neither shows a message before the first save nor removes one after it" (exists) |
| A1 | 1.2 and 3.1; the failure without the change: 1.5 |
| A2 | 1.4 and 2.2; `mode: 'onBlur'` stays in `use-transaction-form.ts` |
| A3 | 4.2; CI job `e2e` (`visual.spec.ts`) |
| A4 | 4.5 |

## 1. The browser tests of the transaction form, before the fix

A click is a real press and release with time between them: `click({ delay: PRESS_TIME_MS })`, as `pressAddButton` in `recurring-transaction-form.spec.ts` does. Without the delay the release can come before the message, and the test is green on the broken form.

- [ ] 1.1 A helper in `src/support/` that counts from now on the `submit` events of the page (a listener on `document`, in the capture phase) and the `POST` requests (`page.on('request')`; a save is a server action). Both specs use it. Move the delayed click there too, so `PRESS_TIME_MS` has one home.
- [ ] 1.2 Test, as a table: the new and the edit form, each with a wrong amount and with a wrong date that still has the focus. Click the save button once. Exactly one `submit`, no `POST`, every expected message is shown, and the first wrong field has the focus. In the new form leave the other fields as they open, so after a wrong date the amount and the category have a message too and the focus goes to the amount. In the edit form wait for the saved value before typing; the one wrong field keeps the focus. Run the case "new form, wrong date" also in the phone size.
- [ ] 1.3 Test: the new and the edit form with right values and the focus still in the amount. One click gives exactly one `POST`, and the list shows the transaction once with this amount. Add the case of the other direction, in both forms: a wrong amount, leave the field so its message shows, correct it, and click once with the focus still in the amount. It saves once.
- [ ] 1.4 Test: in the new form type a wrong amount, press the mouse on the save button, move it off the button and release. No `submit` and no message. Then click into the note: the message of the amount appears.
- [ ] 1.5 Run the spec on the code without the fix and write in the report which cases fail. The cases of 1.2 and the corrected amount of 1.3 have to fail; 1.3 with values that were right from the start is a guard and is green. If a case of 1.2 is green without the fix, the press is too short or the button did not move: repair the test first.

## 2. The fix

- [ ] 2.1 `TransactionForm.tsx`: the save button gets the `onMouseDown` of `design.md`. The tests of section 1 are green.
- [ ] 2.2 `TransactionForm.test.tsx`, "a field that the user leaves before the first save": leaving a wrong date shows its message (the test of the amount exists). It is green before the fix too; it guards the validation on blur.

## 3. The recurring form: tests only

- [ ] 3.1 Test in `recurring-transaction-form.spec.ts`: the same as 1.2 for the new and the edit form, with a wrong amount and with an end date before the start date. The tests "shows every message after the first click from the end date" stay or go into this table; do not keep two tests of the same thing.
- [ ] 3.2 Test: the same as 1.3 for the new and the edit form. "Saves with the first click after the end date is corrected" and "… was left wrong" cover the other direction and stay.
- [ ] 3.3 These tests should be green without a change of the code. If one is red, the form has the defect after all: give its save button the same handler, add the delta for `recurring-transactions`, correct `design.md`, and say so in the report.

## 4. Docs, archive and gates

- [ ] 4.1 `packages/features/AGENTS.md`, the line of `transaction-form/`: the form validates on blur, so the press on the save button must not take the focus, or the button moves under the pointer and the click is lost.
- [ ] 4.2 `git diff --stat origin/main -- apps/e2e/baselines` prints nothing: the look of the form does not change.
- [ ] 4.3 Apply the delta to `docs/specs/transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-first-save-click-not-lost/`.
- [ ] 4.4 `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts src/specs/recurring-transaction-form.spec.ts` is green.
- [ ] 4.5 `pnpm gates` is green on the last commit of the branch.
