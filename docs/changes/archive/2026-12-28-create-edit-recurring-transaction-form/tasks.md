# Tasks

Story: #375

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `packages/shared/core/src/ports/backend-api.ts`; `packages/adapters/backend-api/src/create-recurring-transactions-api.ts`; `packages/port-fakes/src/create-fake-backend-api.ts`
- `packages/shared/config/src/routes/routes.ts`, `packages/shared/config/src/i18n/i18n-namespace.ts`
- `packages/shared/lib/src/action-state/use-dismissible-state.ts`
- `packages/entities/src/recurring-transaction/` (new)
- `packages/features/src/recurring-transaction-form/` (new); `packages/features/src/recurring-transactions-list/`
- `packages/surfaces/src/recurring-transactions/ui/`: the list screen, new `RecurringTransactionNewScreen`, `RecurringTransactionEditScreen`, private `read-failure-alert/`
- `packages/app-shell/src/page-loaders/`: `load-recurring-transaction-{new,edit}-page.ts` (new), `guarded-page-loaders.test.ts`; `packages/app-shell/src/server-actions/recurring-transaction-form.ts` (new)
- `apps/money-tracker/`: `src/app/[locale]/transactions/recurring/{new,[id]/edit}/page.tsx` (new), `failed-reads.test.tsx`, the namespace map, `messages/{en,uk}/recurring-transaction{-form,s-list,s-surface}.json`
- `apps/e2e/src/`: `constants/environment.ts`, new `specs/recurring-transaction-form.spec.ts`, `specs/recurring-transactions.spec.ts`, `specs/page-structure.spec.ts`
- docs: see section 7

No change of the API, no new dependency.

## Proof of each behaviour

`form` is `ui/RecurringTransactionForm.test.tsx`, `schema` is `model/recurring-transaction-form-schema.test.ts`, `body` is `model/build-recurring-transaction-request-body.test.ts`, `create` and `update` are `api/create-{create,update}-recurring-transaction-action.test.ts`, `redirect` is `api/redirect-to-saved-recurring-transaction/redirect-to-saved-recurring-transaction.test.ts`, all in `packages/features/src/recurring-transaction-form/`. `list screen`, `new screen` and `edit screen` are `Recurring{TransactionsScreen,TransactionNewScreen,TransactionEditScreen}.test.tsx` in `packages/surfaces/src/recurring-transactions/ui/`. `row` is `RecurringTransactionCard.test.tsx` of `recurring-transactions-list`. `e2e` is `apps/e2e/src/specs/recurring-transaction-form.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `list screen` (the button, also without a rule); `row` (the link of every status); `e2e` | 5.1, 5.2, 6.2 |
| B2 | `form` (the start values of both forms); `e2e` | 4.1, 6.2 |
| B3 | `form` (every field, the change of the type); `body` | 3.2, 4.2 |
| B4 | `schema` (every limit); `form` (the message is under its field, the action is not called); `create` and `update` (a value that is not valid never reaches the port) | 3.1, 3.5, 4.3 |
| B5 | `form` (both notes in the edit form, one in the new form) | 4.1 |
| B6 | `redirect` (every place, a moved rule and a hidden rule included); `create`; `update`; `form` (the address of "Cancel"); `load-recurring-transaction-{new,edit}-page.test.ts`; `e2e` | 3.4, 3.5, 4.5, 5.4, 6.2, 6.3 |
| B7 | `create` and `update` (the reason of the refusal); `form` (the typed values, each message, the link to sign-in, the old message goes away) | 3.5, 4.4 |
| B8 | `form` (the disabled button); `edit screen` and `load-recurring-transaction-edit-page.test.ts` (an unknown rule); `e2e` (an unknown id) | 4.4, 5.3, 5.4, 6.4 |

Acceptance criteria with a proof of their own: A1 is 6.2, and for the two edits `redirect`; A2 is `body` and `create` (`"1234.50"` arrives at the port as this string); A3 is the CI job `i18n-parity`; A4 is `page-titles.test.ts`, which finds the new pages by itself, and 6.4; A5 is 6.5 and the visual QA of 6.7; A6 is 7.5.

## 1. The port and the shared values

- [x] 1.1 `create-backend-api.test.ts`: `recurringTransactions.findOne`, `create` and `update` send `GET`, `POST` and `PATCH` with the id and the body, and a 422 arrives as an `AppError` with its `details`. Then add the three methods to the port, the adapter and the fake.
- [x] 1.2 `routes.ts`: `transactionsRecurringNew` (`/transactions/recurring/new`) and `getRecurringTransactionEditPath(id)` (`/transactions/recurring/<id>/edit`).
- [x] 1.3 `useDismissibleState` works with any state type, so that a slice can use its own error codes (`design.md` §3). Its tests and its users stay as they are.
- [x] 1.4 Register the namespace `recurringTransactionForm` (`recurring-transaction-form.json`), add the texts of the table below in both locales, and rebuild `core` and `config`.

## 2. The entity `recurring-transaction`

- [x] 2.1 `git mv` `fetch-recurring-transactions` and its test from `recurring-transactions-list/api/`, and `STATUS_SEARCH_PARAM` from its `model/search-params`, into `packages/entities/src/recurring-transaction/` (`api/`, `model/search-params`), because the form reads the list too. No change of behaviour; the list slice imports them from there.

## 3. The slice `recurring-transaction-form`: `model` and `api`

- [x] 3.1 `schema`:
  - amount, currency, category and type as in `transaction-form-schema`;
  - the step is a text: `1`, `99` and ` 7 ` are accepted; an empty text, `0`, `100`, `-1`, `1.5`, `1e1` and `abc` give `stepInvalid`;
  - the start date: 2000-01-01 and 31 December of the next year are accepted, the day before and the day after give `startDateOutOfRange`, an empty one and one that is not in the calendar give `dateInvalid`;
  - the end date: an empty text and the start date itself are accepted, a day before the start date gives `endDateBeforeStart`, a date that is not in the calendar gives `dateInvalid`. It has no upper limit;
  - an end date before the start date is reported together with a missing category, not only after that is fixed;
  - the output of the schema is a valid input of it, because the action checks it again.
- [x] 3.2 `body`: the amount stays a string, the step becomes a number, an empty note and an empty end date are left out.
- [x] 3.3 `api/fetch-recurring-transaction.test.ts`: the rule, `notFound` for the code `NOT_FOUND`, the redirect to sign-in for `UNAUTHORIZED`, `error` for the rest. The model is `fetch-transaction`.
- [x] 3.4 `redirect`: it takes the saved rule and the status of the list, and
  - without a status it opens the page that holds the rule: the first, a later one, and the last one for a rule without a next date;
  - with a status that the rule still has it opens the page of the filtered list that holds it now, also when the edit moved the rule from page 1 to page 2 (A1);
  - with a status that the rule no longer has it opens the first page with that status and reads no list (A1);
  - when a read of the list fails, or no page holds the rule, it opens the first page with the same status;
  - it revalidates `/transactions/recurring` and `/transactions`, because a save can create today's transaction.
- [x] 3.5 `create` and `update`: an invalid value gives `VALIDATION_ERROR` without a call of the port; a refusal with `NO_DATE_LEFT` or `CATEGORY_TYPE_MISMATCH` in `details.reason` gives this reason as the code; a 422 with other details keeps `UNPROCESSABLE_ENTITY`; other codes stay. After a success `create` redirects without a status, `update` with the one it got. The status of the rule comes from the answer of the save.

## 4. The slice `recurring-transaction-form`: the form

The model is `TransactionForm` with `use-transaction-form`. Only the `Cancel` link and the action come from outside.

- [x] 4.1 The start values: a new form has expense, the default currency, an empty amount and category, the interval month, the step 1, today and no end date; without a default currency the field is empty. The edit form has every value of the rule. Both show the note about past dates below the start date, and the edit form also shows the note about the created transactions.
- [x] 4.2 The fields in this order: type, amount, currency, category, note, start date, interval (`Select`), step (text with `inputMode="numeric"`), end date. Every control has an accessible name, and the note about past dates is the description of the start date (`aria-describedby`). A change of the type clears a category of the other type.
- [x] 4.3 Each value of B4 shows its message under its own field, and the action is not called. A change of the start date checks the end date again. A half-typed end date (`validity.badInput` with an empty value) shows `dateInvalid` and is not sent as "no end date" (`design.md` §4).
- [x] 4.4 The save: the button is disabled while it runs (`prepareDeferred`); each error code of the table shows its text and keeps the typed values; `UNAUTHORIZED` shows the link to sign-in; the old message is gone on the next submit, also when that submit stops at a field.
- [x] 4.5 "Cancel" is a link to `/transactions/recurring` with the filter and the page of the list.

Texts (`errors.*` unless named otherwise). The other texts are the ones of `transaction-form.json`:

| Key | en | uk |
|---|---|---|
| `startDateLabel` | Start date | Дата початку |
| `startDateHint` | A start date in the past creates no transactions for past dates. | Дата початку в минулому не створює транзакцій за минулі дати. |
| `intervalLabel` | Interval | Інтервал |
| `interval.day`, `week`, `month`, `year` | Day, Week, Month, Year | День, Тиждень, Місяць, Рік |
| `stepLabel` | Repeat every (number of intervals) | Повторювати кожні (кількість інтервалів) |
| `endDateLabel` | End date (optional) | Дата завершення (необовʼязково) |
| `editHint` | A change does not touch the transactions that were already created. | Зміна не зачіпає вже створених транзакцій. |
| `submit` | Add recurring transaction | Додати регулярну транзакцію |
| `stepInvalid` | Enter a whole number from 1 to 99. | Введіть ціле число від 1 до 99. |
| `startDateOutOfRange` | Enter a date from January 2000 to December of next year. | Введіть дату від січня 2000 року до грудня наступного року. |
| `endDateBeforeStart` | The end date can’t be before the start date. | Дата завершення не може бути раніше дати початку. |
| `NO_DATE_LEFT` | This recurring transaction has no date from today on. Change the start date, the interval or the end date. | Ця регулярна транзакція не має жодної дати від сьогодні. Змініть дату початку, інтервал або дату завершення. |
| `CATEGORY_TYPE_MISMATCH` | The category type does not match the transaction type. | Тип категорії не відповідає типу транзакції. |
| `NOT_FOUND` | The recurring transaction or category could not be found. | Регулярну транзакцію або категорію не знайдено. |

## 5. The screens and the pages

- [x] 5.1 `list screen`: the link "Add recurring transaction" next to the title holds the filter and the page of the list, and is there with rules, without a rule, and when the list cannot be read.
- [x] 5.2 `row`: an active, a paused and a finished rule each have the link "Edit" to their edit page with the filter and the page of the list. `RecurringTransactionListServer` passes the place in the list to the row.
- [x] 5.3 `new screen` and `edit screen`: one `h1` ("Add recurring transaction" / "Додати регулярну транзакцію", "Edit recurring transaction" / "Редагувати регулярну транзакцію"); the form with its props; an alert when a read failed. Without a category the new screen shows a note and a link to a new category, as `TransactionNewScreen` does. For an unknown rule the edit screen says "This recurring transaction does not exist." / "Такої регулярної транзакції не існує.", with a link back to the list, and shows no form.
- [x] 5.4 The loaders and their tests: the guard, the categories, the default currency, the status and the query of "Cancel" from the address; the edit loader also reads the rule and hands `notFound` to the screen instead of a redirect. Add both to `READING_LOADER_LIST` of `guarded-page-loaders.test.ts`.
- [x] 5.5 `server-actions/recurring-transaction-form.ts` with its test, and the two `page.tsx` with `generateMetadata`, `setRequestLocale`, the loader and the screen. Add both pages to `failed-reads.test.tsx`.

## 6. The browser

- [x] 6.1 `API_ENVIRONMENT` gets `APP_TIME_ZONE: 'UTC'`, the time zone of the browser of the suite.
- [x] 6.2 `e2e` with `accountTest`. A new account has no category, so create one through its page first. From the empty list open the form with the button; check the start values; type an amount, choose the category, save with the start date of the form (today). The address is `/transactions/recurring` without a query, and the row shows the amount and "monthly". Then open `/transactions?period=<month of that start date>` and find today's transaction. Go back, follow "Edit", check that the form has the values, change the amount and the step to 2, save, and find the new amount and "every 2 months" in the row; the transaction of today still has the old amount. Take "today" from the start date field, not from the clock of the test.
- [x] 6.3 `e2e`: from the list with `status=active`, "Cancel" of the edit form leads back to `?status=active`. An edit that sets the end date to the start date (today) finishes the rule: the address stays `?status=active`, and the page says that no recurring transaction has this status.
- [x] 6.4 `page-structure.spec.ts`: add `/transactions/recurring/new`, and the edit page through the first link "Edit" of the operator, who saves nothing. `e2e`: the edit page of an unknown id says that the rule does not exist.
- [x] 6.5 `e2e` with `PHONE_VIEWPORT`, in English and Ukrainian: the new and the edit form have no sideways overflow. Add the link "Edit" to the phone test of the first row in `recurring-transactions.spec.ts`, and keep that spec green.
- [x] 6.6 Run the three specs with `--build`. No screen of the visual baselines changes.
- [x] 6.7 Visual QA (`docs/ai/knowledge/visual-qa.md`): both themes, phone and desktop, for the list with the button and "Edit", both forms, the messages under the fields, the error of a save and the unknown rule; and one rule created and edited with the keyboard alone.

## 7. Documents and gates

- [x] 7.1 `docs/architecture/target-architecture.md`: §4 the entity `recurring-transaction`, the feature `recurring-transaction-form`, the reader that left `recurring-transactions-list`, the new user in the rows of `transaction`, `category` and `period`, the two screens; §15 the row `recurring-transactions`.
- [x] 7.2 `packages/entities/AGENTS.md`, `packages/features/AGENTS.md`, `packages/surfaces/AGENTS.md` ("Layout"). `apps/e2e/AGENTS.md`: the rules of the operator are inserted because the operator is read-only and the list needs more than one page, no longer because no screen creates one; and the API of the suite runs in `UTC`.
- [x] 7.3 `pnpm turbo run test --filter=@supertool/lib --filter=@supertool/entities --filter=@supertool/features --filter=@supertool/surfaces --filter=@supertool/app-shell --filter=@supertool/adapter-backend-api --filter=@supertool/money-tracker --force`.
- [x] 7.4 Apply the delta to `docs/specs/recurring-transactions/spec.md`, and let its Purpose say that the user creates and edits rules in a form. Move this folder to the archive.
- [x] 7.5 `pnpm gates` is green on the last commit.
