# A user creates and edits a recurring transaction in a form

Depends on: 02-category-delete-moves-rules, 06-recurring-list-screen

## What

From the page "Recurring" a user opens a form to describe a repeating transaction (a rule) or to change one. The form works like the transaction form and adds the start date, the interval, the step and the end date.

## Behaviour

1. The page "Recurring" offers a button for a new recurring transaction, also when the list is empty, and every row offers "Edit".
2. A new form starts as an expense in the default currency of the user, monthly, every 1 month, from today, without an end date. The edit form has the values of the rule.
3. The form asks for the type, a positive amount with at most two decimals, the currency, a category of the chosen type, an optional note, the start date, the interval, the step and an optional end date. A change of the type clears a category of the other type.
4. A value that is not valid shows a message under its field, and nothing is sent: a missing category, a step that is not a whole number from 1 to 99, a start date outside 1 January 2000 to 31 December of the next calendar year, or an end date before the start date.
5. The form says that a start date in the past creates no transactions for past dates. The edit form says that a change does not touch the transactions that were already created.
6. After a new rule is saved, the page "Recurring" opens without a status filter, on the page of the list that holds the rule. After an edit it opens with the status filter that the list had when the form was opened, on the page that holds the rule now. When that filter hides the rule, or the list cannot be read after the save, the first page with the same filter opens. "Cancel" leads back to the filter and page that the list had.
7. When the save fails, the form keeps the typed values and shows a message, or a link to sign-in when the session has ended. A new rule without any date from today on gets a message that says so. The old message goes away as soon as the user submits again.
8. While the form is being saved, its button is disabled. The edit page of a rule that does not exist says so.

## Acceptance criteria

1. Each behaviour has a test, and an e2e spec creates a rule that starts today, finds today's transaction in the list of transactions, and then edits the rule. Tests cover an edit that moves the rule to another page and an edit that makes the status filter hide it.
2. The amount stays a string from the field to the request.
3. All texts exist in English and Ukrainian.
4. The new pages have titles of their own and one heading of level one each.
5. The form works with the keyboard alone, on a phone and in both themes; the visual QA of the pull request shows it.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Making a rule from an existing transaction, and copying a rule: not planned.
- A list of the coming dates in the form: not planned.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- Examples: `packages/features/src/transaction-form/` and the picker in `packages/entities/src/category/`. One slice never imports another.
- "Today" of the form is the day of the browser and "today" of the API follows its configured time zone. They can differ around midnight; the next date in the answer of the API is the true one. The browser of the e2e suite runs in `UTC` (`apps/e2e/playwright.config.ts`), so give its API the same time zone (`API_ENVIRONMENT` in `apps/e2e/src/constants/environment.ts`); otherwise the spec fails late in the evening UTC.
- The API answers 422 for a category of the other type and for a rule without a date left. `details` of the error tells the two apart (story 01, behaviour 7).
- `packages/features/src/transaction-form/api/redirect-to-saved-transaction/` finds the page of a saved transaction. It is the example for behaviour 6.
- The limits of the step are in `@supertool/config` since the first story.
