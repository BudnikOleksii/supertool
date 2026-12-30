# Tasks

Story: #422

Files that change:

- `packages/shared/ui/src/combobox/`: `Combobox.tsx`, `Combobox.test.tsx`
- `packages/entities/src/category/ui/`: `CategoryPicker.tsx`, `CategoryPicker.test.tsx` (and `category-picker/` when the `ref` needs it)
- `packages/features/src/transaction-form/ui/`: `TransactionForm.tsx`, `TransactionForm.test.tsx`, `transaction-form/use-transaction-form.ts`
- `apps/storybook/src/stories/`: `Combobox.stories.tsx`, `CategoryPicker.stories.tsx`, `Field.stories.tsx`
- `apps/e2e/src/specs/`: `transactions.spec.ts`, `expired-session.spec.ts`, `categories.spec.ts`
- `packages/shared/ui/AGENTS.md`, `packages/entities/AGENTS.md`, `docs/specs/transactions/spec.md`, and this folder

Nothing changes in `apps/money-tracker/messages/`, `apps/e2e/baselines/`, the recurring form, the filters and every other form.

## Proof of each item

| Item | Proof |
|---|---|
| B1 | `TransactionForm.test.tsx` (3.2) |
| B2 | `TransactionForm.test.tsx` (3.3), `transactions.spec.ts` (5.2) |
| B3 | `TransactionForm.test.tsx` (3.4), `Combobox.test.tsx` (1.3), `CategoryPicker.test.tsx` (2.3) |
| B4 | `TransactionForm.test.tsx` (3.5) |
| B5 | `Combobox.test.tsx` (1.2), `TransactionForm.test.tsx` (3.1), `transactions.spec.ts` (5.3: Ukrainian) |
| B6 | `CategoryPicker.test.tsx` (2.2), `TransactionForm.test.tsx` (3.1), `transactions.spec.ts` (5.3: Ukrainian) |
| B7 | `TransactionForm.test.tsx` (3.6: when a message appears and that it is an alert; 3.5: when it goes away); the texts: `transactions.spec.ts`, "requires an amount and a category" and "rejects a date that no list can show" (exist); the look: `transactions.spec.ts` (5.4), and 6.1 in addition |
| B8 | `TransactionForm.test.tsx` (3.7) |
| B9 | `Combobox.test.tsx` (1.4), `CategoryPicker.test.tsx` (2.4); existing: `TransactionFilters.test.tsx`, `CategoryForm.test.tsx`, `DeleteCategoryDialog.test.tsx`, `RecurringTransactionForm.test.tsx`, `ProfileForm.test.tsx`, `recurring-transaction-form.spec.ts`, `onboarding.spec.ts`, all unchanged |
| A1 | the rows above |
| A2 | 3.3 |
| A3 | 3.2, the row "category and date" |
| A4 | 3.4 |
| A5 | 5.2 |
| A6 | 4.1 to 4.3; CI job `storybook` |
| A7 | 6.2; CI job `e2e` (`visual.spec.ts`) |
| A8 | 7.3 |

## 1. `Combobox`

The props are in `design.md`, section 2.

- [x] 1.1 Test, then code: `ref` gives the trigger, and a focus through it leaves the list closed. `PopoverPrimitive.Trigger` takes the `ref` and hands it to `render`; check that the popup still opens at the trigger and still returns the focus to it (existing tests).
- [x] 1.2 Test, then code: with `fieldLabel="Language"` the exact name is `Language, English`; without a choice, `Language, <placeholder>`.
- [x] 1.3 Test, then code: with `errorId` the trigger has `aria-invalid="true"` and `aria-describedby` with this id.
- [x] 1.4 Test: with `error` alone the trigger has neither attribute, and its exact name is the text shown.

## 2. `CategoryPicker`

- [x] 2.1 Test, then code: `ref` gives the trigger, and a focus through it leaves the list closed. The picker keeps its own `triggerRef`; connect both.
- [x] 2.2 Test, then code: with `isFormField` the trigger is a `combobox` with the exact name `Category, Food / Groceries`, or `Category, Select a category` without a choice. The open main list is still named exactly `Category`, and `aria-controls` holds its id while it is open.
- [x] 2.3 Test, then code: with `isFormField` and `errorId` the trigger has `aria-invalid="true"` and `aria-describedby` with this id.
- [x] 2.4 Test: with `error` and without `isFormField` the trigger is a `button` named exactly `Category`, without `aria-invalid` and `aria-describedby`. The other tests of the file stay as they are.

## 3. The form

`TransactionForm.test.tsx` has no jest-dom. Read the description with a small helper: the text of the elements whose ids are in `aria-describedby`; it throws when an id has no element. Let `renderCreateForm` take the default currency, so a test can start without one. Adapt the queries of the existing tests: the category is a `combobox` named `Category, …`, and `getByRole('combobox')` without a name now finds two fields.

- [x] 3.1 Test, then code: the exact names `Currency, USD` and `Category, Food`, and without a choice `Currency, Select a currency` and `Category, Select a category`.
- [x] 3.2 Test, then code, as a table over a new, a copied and an edited transaction: all four wrong → amount; currency, category and date → currency; category and date → category; date → date. No action is called. A copied or edited category is cleared by a change of the type, a currency by choosing the chosen one again. Before the check of the focus let the timers of the form run out: the library may move the focus a second time, and a `waitFor` alone could catch a state in between.
- [x] 3.3 Tests: only the category is missing, and only the currency is missing. The focus is on this field, `aria-expanded` is `false` and no listbox is on the page.
- [x] 3.4 Test, then code: after a failed save each of the four fields is found by its name, has `aria-invalid="true"`, and its description is exactly the text of its message. Give each `FieldError` an id next to the ids of the fields (`transaction-amount-error`).
- [x] 3.5 Test: correct each of the four fields after the failed save. Its message goes away, the field is not invalid (`aria-invalid` missing or `false`), and it has no `aria-describedby`; the other fields keep theirs.
- [x] 3.6 Test: in a new form, focus and leave the currency and the category without a choice, then leave the empty amount. When the message of the amount is there, it is the only alert. To show that the test works, pass `field.onBlur` in a scratch worktree and see it fail.
- [x] 3.7 Extend "a save that fails": with the focus on the note before the save, after the answer no field has `aria-invalid="true"` or a description, and the focus is still on the note.

## 4. Storybook

- [x] 4.1 `Combobox.stories.tsx`: a story `Error` with `fieldLabel`, `error`, `errorId` and a `FieldError` with this id. The `play` function checks the name, the invalid state and `toHaveAccessibleDescription`.
- [x] 4.2 `CategoryPicker.stories.tsx`: the same as a story `FormFieldWithError` with `isFormField`, and a story with this field open, so axe checks the role with `aria-controls`. The story `Error` stays: the look without the role.
- [x] 4.3 `Field.stories.tsx`, `WithError`: the message has an id and the input points to it. The `play` function checks the description. `Input.stories.tsx` has its `Error` story already.

## 5. The browser

- [x] 5.1 Adapt the locators of the category field in the form of a transaction from `button` to `combobox`: `transactions.spec.ts` (`saveExpense`), `expired-session.spec.ts` (two places), `categories.spec.ts` (`addExpense`). `src/support/recurring-transactions.ts` and `recurring-transaction-form.spec.ts` stay: they use the recurring form. `dashboard.spec.ts` ("opens the form as an expense of today in the default currency") opens this form too and stays: Playwright matches a part of the name, so `UAH` finds `Currency, UAH`.
- [x] 5.2 Test in `transactions.spec.ts`: on `/transactions/new` start on the amount and use only `page.keyboard` from there: type an amount, reach the note with Tab, type a note, press Enter. The closed category field has the focus, is invalid and has the description "Choose a category."; the address is unchanged. Then ArrowDown opens the list, and a choice with the keyboard removes the message and returns the focus to the field.
- [x] 5.3 Test on `/uk/transactions/new`: the exact names `Валюта, <currency of the account>` and `Категорія, Оберіть категорію`.
- [x] 5.4 Test in `transactions.spec.ts` that the look stays (no baseline shows this form), on `/transactions/new` in both sizes (`VIEWPORT_BY_NAME`) and both themes (`forceTheme`). Assertions, no screenshot. Find each field by its `[data-slot="field"]` and title, and the closed currency and category as the `button` element inside, so the test does not depend on the role or the name:
  - before the save: the currency shows only `UAH` and the category only "Select a category", without the name of the field (the currency also has its `▼`); each of the four fields is 40 px high and as wide as its `[data-slot="field"]`; none has the border colour of an error;
  - then remove the currency (choose `UAH` again), enter a wrong date and save: the currency shows only "Select a currency", the category is as before; all four fields keep the height and the width and have the border colour of `--error` (`rgb(179, 38, 30)` light, `rgb(242, 184, 181)` dark);
  - each message is in the `[data-slot="field"]` of its own field, 12 px under it (`getSpaceBetween`), with the same left edge.

  This test guards the present look, so it is green on the code of `main` too: run it once there, in a scratch worktree. To show that it works, break the look in that worktree (the name of the field in the visible text of the category) and see it fail.

## 6. What a user sees

- [x] 6.1 Visual QA as `docs/ai/knowledge/visual-qa.md` says: the form with all four errors, in both themes and both sizes. The look is the same as on `main`.
- [x] 6.2 `git diff --stat origin/main -- apps/money-tracker/messages apps/e2e/baselines` prints nothing.

## 7. Docs, archive and gates

- [x] 7.1 `packages/shared/ui/AGENTS.md`: `error` of `Combobox` is only the look, `errorId` marks the field as invalid, `fieldLabel` puts the name of the field before the value. `packages/entities/AGENTS.md`, the line of `CategoryPicker`: what `isFormField` changes and why the filters do not use it.
- [x] 7.2 Apply the delta to `docs/specs/transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-transaction-form-error-focus/`.
- [x] 7.3 `pnpm --filter @supertool/e2e test:e2e --build` is green for `src/specs/transactions.spec.ts`, `src/specs/expired-session.spec.ts` and `src/specs/categories.spec.ts`, and `pnpm gates` is green on the last commit of the branch.
