# Tasks

Story: #413

A comma that a user types becomes a point before the amount is checked. The check itself, `POSITIVE_AMOUNT_PATTERN`, stays as it is, because the API and the import use it too. So a value with two marks or with three digits after the mark still fails it.

Files that change:

- `packages/shared/core/src/primitives/money/replace-decimal-comma.ts` (new) and its test. It is in `core`, next to `normalizeAmount`, because two slices use it and a slice cannot import another one.
- `packages/features/src/transaction-form/model/transaction-form-schema.ts`
- `packages/features/src/recurring-transaction-form/model/recurring-transaction-form-schema.ts`
- the tests named below, and `packages/features/src/recurring-transaction-form/ui/test-support/TestMessages.tsx` (the locale)

Not touched: `apps/api`, `packages/shared/config`, `normalizeAmount`, the generated client, the message files.

## Proof of each behaviour

All in `packages/features/src/`. "Accepted" is `12,5`, `12,50` and `12.5`, each saved as `12.50`. "Refused" is `1,234.50`, `1.234,50`, `1,2,3` and `1,234`.

| Behaviour | Proof |
|---|---|
| B1 | `transaction-form/ui/TransactionForm.test.tsx` (new and edited); `transaction-form/api/create-{create,update}-transaction-action.test.ts` (the request) |
| B2 | `recurring-transaction-form/ui/RecurringTransactionForm.test.tsx` (new and edited); `recurring-transaction-form/api/create-{create,update}-recurring-transaction-action.test.ts` (the request) |
| B3 | the two form tests, in `en` and in `uk`, with a comma and with a point |
| B4 | the two form tests (the message, nothing sent); `transaction-form/model/transaction-form-schema.test.ts`; `recurring-transaction-form/model/recurring-transaction-form-schema.test.ts` |

Acceptance criteria: A1 is the table above. A2 is the four action tests, and an empty diff of `apps/api` and `packages/adapters`. A3 is the unchanged import code and its unchanged tests. A4 is step 8.

## Steps

Write each test before its code and run it. The refused values and the point already behave this way on `main`, so their tests are green from the start; they protect it.

- [x] 1. `replace-decimal-comma.test.ts` in `core`, then `replaceDecimalComma(value: string): string`: it replaces the first comma with a point (`12,5` gives `12.5`), leaves `12.5` and `12` as they are, and removes no mark (`1,234.50` gives `1.234.50`, `1,2,3` gives `1.2,3`).
- [x] 2. `transaction-form-schema.test.ts`: the accepted values give `12.50`; the refused ones and `0,00` give exactly the issue `amountInvalid`. Then put `.overwrite(replaceDecimalComma)` between `.trim()` and `.regex(…)` of `amount`. In zod 4 `.overwrite` keeps the string schema, so the inferred type of the form does not change.
- [x] 3. `recurring-transaction-form-schema.test.ts` and its schema: the same.
- [x] 4. `TransactionForm.test.tsx`: let the render helpers take a locale (default `en`). For a new and for an edited transaction, in `en` and in `uk`: each accepted value calls the action once with the amount `12.50`, a string. For both targets each refused value shows the message of `amountInvalid` and calls no action.
- [x] 5. `RecurringTransactionForm.test.tsx`: the same. `TestMessages` gets an optional `locale` (default `en`).
- [x] 6. The four action tests: with the amount `12,5` in the values, the port is called with a body whose amount is the string `12.50`. For the transactions no test checks the body today; add the check for the create and for the update.
- [x] 7. Apply the deltas to `docs/specs/transactions/spec.md` and `docs/specs/recurring-transactions/spec.md`, and archive this folder.
- [x] 8. Gates: `pnpm turbo run test --filter=@supertool/core --filter=@supertool/features --force`, then `pnpm gates` in the last commit of the branch.
