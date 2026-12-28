# Design

"Rule" is a recurring transaction.

## 1. The shape of the slice

| Decision | Answer |
|---|---|
| Slice | `packages/features/src/recurring-transaction-form/`, segments `ui`, `api`, `model`; capability `recurring-transactions` |
| Actions | `createCreateRecurringTransactionAction` and `createUpdateRecurringTransactionAction`; each revalidates and redirects after a success. Bound in `server-actions/recurring-transaction-form.ts` |
| Slots | none. "Edit" is a plain link in the row; a slot for the actions of a row comes with the story that adds the first action |
| State | react-hook-form; the filter and the page of the list stay in the address of the form |
| Messages | `recurringTransactionForm`; the screens use `recurringTransactionsSurface` |
| Surface | the existing `recurring-transactions` |

It is a slice of its own and not a mode of `transaction-form`: the fields, the schema, the action and the redirect differ. The parts that both use are already in `entities`.

## 2. The entity `recurring-transaction`

The redirect after a save has to read the list, and one feature never imports another. So the reader of the list and the name of the status parameter move into a new entity, as `fetch-transactions` did.

An entity does not import another one, and the page parameter belongs to `transaction`. So the parser and the builder of the list address stay in `recurring-transactions-list`. The page loaders of the form use them for "Cancel", because `app-shell` may import both slices. Only the redirect adds the status and the page to the address by itself.

Rejected: the reader in the entity `transaction`. A rule is no transaction, and later stories need a home for what the slices of rules share.

## 3. The reason of a refusal

`toActionState` drops `details`, but the form has to tell `NO_DATE_LEFT` from `CATEGORY_TYPE_MISMATCH`. The slice has its own state in `model/`: the `ActionState` whose error code may also be a `RecurringTransactionRefusalReason` of `@supertool/config`. A small helper in `api/` reads `details.reason` with a type guard and falls back to `toActionState`. `ActionErrorMessage` takes any text as the code, so the reasons are plain message keys. `useDismissibleState` becomes generic over the state.

Rejected: a `reason` in the shared `ActionState`. No other form needs it.

## 4. Two traps of the fields

- **The step is a text in the form.** The values that the resolver returns go through the same schema again in the action. A schema that turned the text into a number would reject its own output. The number is made in the request body.
- **A half-typed end date looks empty.** The browser gives such a date field the value `''`, which here means "without an end". The rule would then silently run for ever. The form asks the field for `validity.badInput` when it checks the values. The other date field needs no such check, because an empty start date is an error anyway.

## 5. The interval

`RecurrenceInterval` comes from the API contract. The list of its values for the `Select` is in the `model` of the slice and is checked against this type, as `TRANSACTION_TYPE_LIST` is.

## 6. When the values are checked

On a submit, and after the first submit on every change (`mode: 'onSubmit'`, `reValidateMode: 'onChange'`). `transaction-form` checks on leaving a field. There a press on the button takes the focus from the last field, its message comes or goes, the button moves between press and release, and the browser sends no click.

Rejected: a reserved line under each field. A message can take two lines on a phone, so the button would still move.
