# The recurring transaction form leads to the first wrong field and says why it is wrong

Depends on: 01-transaction-form-errors

## What

When a user saves the form of a recurring transaction with a mistake, the focus moves to the first wrong field, and that field says to a screen reader why it is wrong. The currency and the category of this form also say both their name and their value. The story covers the form of a new and of an edited recurring transaction.

## Behaviour

1. When the user saves the form with one or more wrong values, the focus moves to the first wrong field from the top of the screen: amount, currency, category, start date, step, end date. Nothing is sent.
2. When only the category is missing, the focus moves to the category. When only the currency is missing, it moves to the currency. The list of the field stays closed.
3. While a message is shown under one of these six fields, assistive technology reports this field as invalid, and the message is part of the description of the field.
4. The start date is always described by its hint about dates in the past. While it has an error, it is described by the hint and by the message.
5. When the message goes away, the field is no longer reported as invalid and is no longer described by it. The start date keeps its hint.
6. The accessible name of the currency holds the name of the field and the chosen value, for example "Currency, EUR" ("Валюта, EUR" in Ukrainian). The accessible name of the category does the same with the text that the field shows, for example "Category, Taxi". Without a choice the name holds the name of the field and the placeholder.
7. The texts of the messages and the look of the form stay as they are. The messages still appear when the user saves and then follow each change of a value; leaving a field neither shows nor removes one. A message is still announced as soon as it appears.
8. An error that the server returns after the save stays a general message under the form. It marks no field as invalid and moves no focus to a field.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers behaviour 7 or 8 counts.
2. A test fills in everything except the category, saves, and finds the focus on the closed category field.
3. A test saves the form with a missing category and an end date before the start date, and finds the focus on the category.
4. For each of the six fields a test finds the wrong field by its name and checks its invalid state and its accessible description. For the start date the description holds the hint and the message.
5. An e2e test repeats criterion 2 with the keyboard alone.
6. No visual baseline changes, and no message is added or changed in `messages/`.
7. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The form of a transaction: story `01-transaction-form-errors`.
- The type and the interval: they always have a valid value.
- The forms of sign-in, sign-up, password, profile, category, deletion of the account and onboarding: not planned here.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- No risky path is touched.
- The form is `packages/features/src/recurring-transaction-form/ui/`; its fields are in `PaymentFields.tsx`, `ScheduleFields.tsx` and `FormRow.tsx`. Use what story 01 added to `Combobox`, `CategoryPicker` and `FieldError`. One slice never imports another.
- Trap: `react-hook-form` 7.94.0 moves the focus in the order in which the fields were registered, not in the order of the screen. Check the order when a field moves to another component.
- Trap: the resolver reads the element of the end date from the form library to find a date that is typed only in part (`recurring-transaction-form-resolver.ts`). A date typed in part must still get its message.
- Tests of this form look for `button` with the name "Category" and for `combobox` with the name of the currency: `RecurringTransactionForm.test.tsx`, `packages/surfaces/src/recurring-transactions/ui/RecurringTransactionNewScreen.test.tsx`, `apps/e2e/src/specs/recurring-transaction-form.spec.ts`, `apps/e2e/src/support/recurring-transactions.ts`. They change when the role or the name does.
