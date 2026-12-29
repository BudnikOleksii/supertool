# The transaction form leads to the first wrong field and says why it is wrong

## What

When a user saves the form of a transaction with a mistake, the focus moves to the first wrong field, and that field says to a screen reader why it is wrong. Today the messages are not tied to their fields, and the focus never reaches the currency and the category. These two fields also start to say both their name and their value. The story covers the form of a new, a copied and an edited transaction.

## Behaviour

1. When the user saves the form with one or more wrong values, the focus moves to the first wrong field from the top of the screen: amount, currency, category, date. Nothing is sent.
2. When only the category is missing, the focus moves to the category. When only the currency is missing, it moves to the currency. The list of the field stays closed.
3. While a message is shown under the amount, the currency, the category or the date, assistive technology reports this field as invalid, and the message is the description of the field.
4. When the message goes away, the field is no longer reported as invalid and has no description from it.
5. The accessible name of the currency holds the name of the field and the chosen value, for example "Currency, EUR" ("Валюта, EUR" in Ukrainian). Without a choice it holds the name and the placeholder, for example "Currency, Select a currency".
6. The accessible name of the category follows the same rule: "Category, Taxi" with the text that the field shows for the chosen category, and the name with the placeholder without a choice.
7. The texts of the messages, the look of the form, and when a message appears and goes away stay as they are. A message is still announced as soon as it appears.
8. An error that the server returns after the save stays a general message under the form. It marks no field as invalid and moves no focus to a field.
9. The currency and category fields on every other screen keep their role, their name and their behaviour.

## Acceptance criteria

1. Each behaviour has a test. An existing test that covers behaviour 7, 8 or 9 counts.
2. A test fills in everything except the category, saves, and finds the focus on the closed category field.
3. A test saves the form with a missing category and a wrong date, and finds the focus on the category.
4. For each of the four fields a test finds the wrong field by its name and checks its invalid state and its accessible description.
5. An e2e test repeats criterion 2 with the keyboard alone.
6. The stories of the changed components in Storybook show the state with an error, and their accessibility check is green.
7. No visual baseline changes, and no message is added or changed in `messages/`.
8. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The form of a recurring transaction: story `02-recurring-form-errors`. It uses the same components, so until then it must work as today.
- The forms of sign-in, sign-up, password, profile, category, deletion of the account and onboarding: not planned here.

## Notes

- Capability: `docs/specs/transactions/spec.md`. The requirement "The parent field and the target fields open from the keyboard" in `docs/specs/categories/spec.md` says that the name of those fields is the chosen category; it stays true.
- No risky path is touched.
- The form is `packages/features/src/transaction-form/ui/TransactionForm.tsx`. The shared parts are `Combobox`, `Input` and `FieldError` in `packages/shared/ui/src/` and `packages/entities/src/category/ui/CategoryPicker.tsx`.
- Trap: `react-hook-form` 7.94.0 moves the focus in the order in which the fields were registered, not in the order of the screen. In this form `register('date')` runs before the `Controller` of the currency and of the category, so a passed `ref` alone focuses the date first. Criterion 3 catches this.
- Trap: the form validates on blur. The currency and the category do not report a blur to the form today; when they start to, a message appears earlier than now, which breaks behaviour 7.
- Trap: `aria-invalid` is not meant for the role `button`, which the category has today. The role `combobox`, which the currency has, supports it. The filters of the transactions use the same picker and must not change (behaviour 9).
- `CategoryPicker` also names its lists with the text of `ariaLabel`. The lists keep the name "Category" without the value.
- Tests of this form look for `button` with the name "Category" and for `combobox` with the name "USD": `TransactionForm.test.tsx`, `apps/e2e/src/specs/transactions.spec.ts`, `apps/e2e/src/specs/expired-session.spec.ts`. They change when the role or the name does.
