# Tasks

Story: #424

Files that change:

- `packages/features/src/recurring-transaction-form/ui/`: `RecurringTransactionForm.tsx`, `RecurringTransactionForm.test.tsx`, and in `recurring-transaction-form/`: `use-recurring-transaction-form.ts`, `PaymentFields.tsx`, `ScheduleFields.tsx`, `FormRow.tsx`
- `packages/surfaces/src/recurring-transactions/ui/RecurringTransactionNewScreen.test.tsx`
- `apps/e2e/src/`: `specs/recurring-transaction-form.spec.ts`, `specs/transactions.spec.ts` (only its helpers move out), `support/recurring-transactions.ts`, new `support/form-field.ts` and `support/press-tab-until-focused.ts`
- `packages/features/AGENTS.md`, `docs/specs/recurring-transactions/spec.md`, and this folder

Nothing changes in `packages/shared/ui`, `packages/entities`, the form of a transaction, `apps/money-tracker/messages/` and `apps/e2e/baselines/`. The props this form needs exist since #422: `ref`, `fieldLabel` and `errorId` of `Combobox`; `ref`, `isFormField` and `errorId` of `CategoryPicker`; `FieldError` passes an `id` on.

## Proof of each item

`Form.test` is `packages/features/src/recurring-transaction-form/ui/RecurringTransactionForm.test.tsx`; `form.spec` is `apps/e2e/src/specs/recurring-transaction-form.spec.ts`.

| Item | Proof |
|---|---|
| B1 | `Form.test` (2.1) |
| B2 | `Form.test` (2.2), `form.spec` (4.3) |
| B3 | `Form.test` (3.1) |
| B4 | `Form.test` (3.1, 3.2) |
| B5 | `Form.test` (3.2) |
| B6 | `Form.test` (1.1), `form.spec` (4.4: Ukrainian) |
| B7 | when a message comes and goes, and that it is an alert: `Form.test` (3.3) and its existing tests of the blur, the correction and the end date typed only in part; the texts and the look: `form.spec` (4.5) |
| B8 | `Form.test` (2.3) |
| A1 | the rows above |
| A2 | 2.2 |
| A3 | 2.1, the row "category and end date" |
| A4 | 3.1 |
| A5 | 4.3 |
| A6 | 5.1; CI job `e2e` (`visual.spec.ts`) |
| A7 | 5.4 |

## 1. The names of the currency and the category

- [x] 1.1 Test, then code: the exact names `Currency, USD` and `Category, Rent`, and without a choice `Currency, Select a currency` and `Category, Select a category`. In `PaymentFields.tsx` the currency gets `fieldLabel` and the category `isFormField`. The group of the type and the interval stay as they are.
- [x] 1.2 Adapt the queries of the existing tests: the category is a `combobox` named `Category, …`, and the currency is found by its new name. The files are `RecurringTransactionForm.test.tsx` and `RecurringTransactionNewScreen.test.tsx`.

## 2. The focus after a failed save

`react-hook-form` focuses in the order of registration. Here that is the order of the screen only because the fields are split into two components: `PaymentFields` renders its two `Controller`s before `ScheduleFields` registers its inputs. (The first version of this file said that the order differs; the implementation showed that it does not, so no test can tell `shouldFocusError: false` from the default today.) The order must not depend on this split, so the form does what `transaction-form/use-transaction-form.ts` does (one slice never imports another, so the few lines are written again): `shouldFocusError: false`, one constant list `amount`, `currency`, `categoryId`, `startDate`, `step`, `endDate`, and a second argument of `handleSubmit` that calls `setFocus` for the first name with an error. The two `Controller`s pass `field.ref`. The resolver stays as it is; the end date is still registered with `register('endDate')`, so the resolver still finds its element.

Use fake timers and let them run out before the check of the focus: `setFocus` works in a timer, and the library may move the focus a second time.

- [x] 2.1 Test, then code, as a table over a new and an edited recurring transaction. No action is called in any row:

  | Wrong | Focus |
  |---|---|
  | all six | amount |
  | currency, category, start date, step, end date | currency |
  | category, start date, step, end date | category |
  | category, end date before the start date | category |
  | start date, step, end date | start date |
  | step, end date | step |
  | end date | end date |

  A wrong start date hides the check of the range, so when the start date is wrong too, the end date is made wrong with `setHalfTyped`. An existing category is cleared by a change of the type, an existing currency by choosing the chosen one again.
- [x] 2.2 Tests: only the category is missing, and only the currency is missing. The focus is on this field, `aria-expanded` is `false`, and no listbox is on the page.
- [x] 2.3 Test: the server refuses the save, with the focus on the note before it. After the answer the general message is the only alert, none of the six fields has `aria-invalid="true"`, only the start date has a description (its hint), and the focus is still on the note.

## 3. The wrong field says why it is wrong

`FormRow` gets the id for its `FieldError`; the ids come from `useId`, like the other ids of these components. A field points to the message only while the message is on the screen. `Input` sets `aria-invalid` from `error` already. No jest-dom here: read the description with a small helper that joins the texts of the elements of `aria-describedby` and throws when an id has no element.

- [x] 3.1 Test, then code: after a failed save with all six wrong, each field is found by its name, has `aria-invalid="true"`, and its description is exactly the text of its message. The one of the start date is exactly the hint and then the message.
- [x] 3.2 Test: correct each of the six fields after this save. Its message goes away, it is not invalid (`aria-invalid` missing or `false`) and it has no `aria-describedby`; the start date has exactly its hint again. The other fields keep their state and description. The end date is corrected with `removeHalfTyped` and a `keyup`.
- [x] 3.3 Test: leaving a field changes no message. In a new form with wrong values and no save yet, focus and leave each of the six fields: no alert. After the failed save do it again: the same six alerts, in the order of the screen.

## 4. The browser

- [x] 4.1 Adapt the locators of the category from `button` to `combobox`: `fillPayment` in `support/recurring-transactions.ts`, and "creates a rule that starts today and then edits it" in `form.spec`. "starts as a monthly expense from today without an end" looks for the exact name `Currency, UAH`.
- [x] 4.2 Move the helpers that 4.3 and 4.5 share with `transactions.spec.ts` out of that file, without a copy: `pressTabUntilFocused` to `support/press-tab-until-focused.ts`; `FormField`, `getFormField`, `expectFieldSize`, `expectMessageUnderField` and the colours of an error to `support/form-field.ts`. The tests of `transactions.spec.ts` stay the same.
- [x] 4.3 Test in `form.spec`: on the form of a new rule start on the amount and use only `page.keyboard` from there: type an amount, reach the note with Tab, type a note, press Enter. The closed category has the focus, is invalid and has the description "Choose a category."; no listbox is on the page and the address is unchanged. Then ArrowDown opens the list, and a choice with the keyboard removes the message and returns the focus to the field.
- [x] 4.4 Test on `/uk/transactions/recurring/new`: the exact names `Валюта, UAH` (the currency of the account) and `Категорія, Оберіть категорію`.
- [x] 4.5 Test in `form.spec` that the look and the texts stay (no baseline shows this form), in both sizes (`VIEWPORT_BY_DEVICE`) and both themes (`forceTheme`). Assertions, no screenshot. Find each field by its `[data-slot="field"]` and title, and the closed currency and category as the `button` element inside, so the test does not depend on the role or the name:
  - before the save: the currency shows only `UAH` with its `▼` and the category only "Select a category"; each of the six fields is as high as in the form of a transaction (40 px) and as wide as its `[data-slot="field"]`; none has the border colour of an error; the hint is under the start date;
  - then remove the currency (choose `UAH` again), enter a start date out of the bounds, the step 0 and a half-typed end date, and save: the currency shows only "Select a currency", the category is as before; the six fields keep their size and have the border colour of an error;
  - each field has its own message with the text of `messages/en/recurring-transaction-form.json`, 12 px under the content of the field (`[data-slot="field-content"]`; for the start date that is under the hint), with the same left edge.

  This test guards the present look, so it is green on the code of `main` too: run it once there, in a scratch worktree. To show that it works, break the look in that worktree (the name of the field in the visible text of the category) and see it fail.

## 5. What a user sees, docs, archive and gates

- [x] 5.1 `git diff --stat origin/main -- apps/money-tracker/messages apps/e2e/baselines` prints nothing. Visual QA as `docs/ai/knowledge/visual-qa.md` says: the form with all six errors, in both themes and both sizes, looks as on `main`.
- [x] 5.2 `packages/features/AGENTS.md`, the line of `recurring-transaction-form/`: after a failed save the focus follows the list of fields in `use-recurring-transaction-form`, not the order of registration, so a field that moves on the screen moves in this list too.
- [x] 5.3 Apply the delta to `docs/specs/recurring-transactions/spec.md` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-recurring-form-errors/`.
- [x] 5.4 `pnpm --filter @supertool/e2e test:e2e --build` is green for each spec that changed or uses a changed helper: `src/specs/recurring-transaction-form.spec.ts`, `src/specs/recurring-transactions.spec.ts`, `src/specs/recurring-transaction-actions.spec.ts`, `src/specs/recurring-transactions-bulk-delete.spec.ts` and `src/specs/transactions.spec.ts`. `pnpm gates` is green on the last commit of the branch.
