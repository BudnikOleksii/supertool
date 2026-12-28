# Design

"Rule" is a recurring transaction.

## 1. The next date is calculated on every read and not stored

The next date depends on the rule and on today, so a stored one is wrong from the next midnight on, and nothing in this story could move it: there is no background job yet. The table therefore holds only what the user entered, and `created_at`.

- `findNextRecurringDate({ startDate, interval, step, endDate, today })` returns the date or `null`. It is the only place that knows the rhythm. `POST` uses it to refuse a rule without a date left, and both reads use it for the answer.
- One request reads the clock once and uses that `today` for all its rules.
- **The list** reads all rules of the user with their categories in one query, adds the next date, sorts, and then cuts the page in the service. The total is the length of the same list. The order is the next date ascending, `null` last, then `id` ascending (the UUIDv7 is unique, so the order is total).

Rejected:

- **The same calculation in SQL**, so that `ORDER BY` and `LIMIT` run in the database: the rhythm would exist twice, in SQL and in TypeScript, and the two could differ.
- **A column `next_date` that a read brings up to date**: a `GET` would write, and it would move past dates that story `03-create-due-transactions` has to create.

Cost: the list reads every rule of one user. A person has tens of rules, not thousands. Story 03 stores a date together with the transaction it creates; it can add the column it needs then, and `created_at` tells it the day on which an older rule was stored.

## 2. How a date is found

All dates are `YYYY-MM-DD` texts; no timestamp takes part.

- Day and week: the distance from the start date in days, rounded up to a multiple of the step (a week is 7 days).
- Month and year: the number of whole steps from the month of the start date to the month of today, then one more step when the result is before today (a year is 12 months). Every candidate is counted from the **start date**, never from the previous candidate; that is what brings a rule from the 31st back to the 31st after February.
- A start date from today on is itself the next date. A candidate after the end date gives `null`.

The number of steps is calculated, never found by a loop over the dates: a daily rule may start in the year 0100.

`packages/shared/core/src/primitives/date/` gets the two pure steps, `addCalendarDays` and `addCalendarMonths` (the last day of a shorter month). `getNextCalendarDate` there becomes a call of `addCalendarDays`, so the parsing and the formatting are not written again. What is specific to a rule, and `getDateInTimeZone`, which only the API needs, stay in the module.

## 3. Today and the time zone

- The variable is `APP_TIME_ZONE`, default `Europe/Kyiv`. Not `TZ`: that one changes every local date of the Node process.
- `envSchema` accepts a value when `new Intl.DateTimeFormat('en', { timeZone })` does not throw. Checked on 2026-12-28 with Node 26.15.1, the version of the Docker image: `Europe/Kyiv` and `UTC` pass; `Mars/Base` and an empty text throw. Do not compare with `Intl.supportedValuesOf('timeZone')` or with `resolvedOptions().timeZone`: Node names this zone `Europe/Kiev`.
- `getDateInTimeZone({ now, timeZone })` builds the text from `formatToParts` with the Gregorian calendar and Latin digits. The moment is a parameter, so a test needs no real time.

## 4. The contract

| Field | Request | Answer |
|---|---|---|
| `type`, `amount`, `currency`, `categoryId`, `note` | as in `CreateTransactionDto`; `note` is optional | as in `TransactionResponseDto`, with `categoryName` and `categoryParentName` |
| `startDate` | required | text |
| `interval` | required: `day`, `week`, `month`, `year` | the same enum, `RecurrenceInterval` |
| `step` | required, an integer from 1 to 99; the text `"2"` is refused | number |
| `endDate` | optional; `null` is refused, as for `note` | text or `null` |
| `nextDate` | not accepted | text or `null` |
| `id`, `createdAt`, `updatedAt` | not accepted | as in `TransactionResponseDto` |

A refusal with 422 has `details.reason`: `CATEGORY_TYPE_MISMATCH` or `NO_DATE_LEFT`. The checks run in this order, and the first that fails is the answer: the values (400), the category exists (404), its type (422), a date is left (422). The two reasons are in `@supertool/config` next to the limits of the step, because the form of story 07 tells them apart.

## 5. Table `recurring_transactions`

The columns follow `transactions` (same types for `amount`, `currency`, `note` and the timestamps) plus `start_date` and `end_date` (`date`, the second nullable), `interval` (a new `pgEnum`, `recurrence_interval`) and `step` (`integer`).

- `user_id` references `users` with `on delete cascade`; (`user_id`, `category_id`) references `transaction_categories` with `on delete restrict`, as in `transactions`.
- Checks: `amount > 0`, `step` between 1 and 99, `end_date >= start_date`.
- One index on (`user_id`, `category_id`): it serves the list of a user and the check of the foreign key.

`restrict` has two effects. `UsersRepository.deleteAccountScoped` has to delete the rules before the categories, or an account with a rule cannot be deleted. And until story `02-category-delete-moves-rules` is merged, the delete of a category that a rule uses fails with a 500 and changes nothing; that story defines the answer.
