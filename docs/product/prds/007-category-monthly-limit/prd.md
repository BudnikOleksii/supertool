# A monthly limit for an expense category

Concept: #491

## Problem

A person sees what a category cost in a month, but not whether that is too much. To answer "can I still spend on this?" they remember a limit and compare it by head, or learn about the overspending after the month.

How often this happens was not measured. The feature helps only a person who records expenses during the month, not one who imports a file at its end.

## Goals

- A person sets, changes and removes a monthly limit on a main expense category.
- In the current month they read on one screen, for each category with a limit, what is left or by how much the limit is exceeded, without a calculation.

## Non-goals

- A comparison for past or future months, and a history of limits. The owner chose the current month only. Old values are not kept, so a history added later starts on the day it is added.
- Limits on subcategories and on income, and one limit for all expenses.
- Carrying what is left, or the overspending, to the next month.
- Alerts, and limits on the dashboard.
- Planned recurring payments in the comparison. They can become their own idea.
- Exchange rates, and a mark that a category has expenses in other currencies.
- Limits in the files of the export and the import.

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | Which months are compared with the limit? | The current month only. Past and future months look as today, and old values of a limit are not kept. | owner, comment 8275408334 |
| 2 | What happens to limits when the default currency changes? | A limit keeps the currency it was set in. While the default currency is another one there is no comparison, and the row says in which currency the limit is set. The comparison returns with the currency. | owner, comment 8275408334 |
| 3 | What about expenses in another currency than the limit? | They are not counted. The form says next to the limit that only expenses in its currency count. The row has no mark. | owner, comment 8275408334 |
| 4 | Do recurring payments that are still to come this month count? | No. | owner, comment 8275408334 |
| 5 | What happens to the limit when a main category becomes a subcategory? | It is removed, and the form warns before the save. | owner, comment 8275408334 |

## Assumptions

These were announced in comment 8268603960. The owner accepted the recommendations of that comment and did not object to these points, but did not answer them one by one:

- The limit is optional, can be changed or removed at any time, and repeats every month. A change applies to the whole current month.
- A limit is more than zero, has at most two decimals, and is at most as large as the amount of one transaction (999,999,999,999.99). It cannot be set without a default currency.
- The row says the result in words, not by colour alone. Spending exactly the limit is not over it.
- Transactions dated later in the current month count, because the total of the category already holds them.
- A delete of the category removes its limit. The limit of the category that takes its transactions does not change.
- Income, subcategories and categories without a limit look as today.
- The view still opens on the month of the last transaction. When nothing is recorded this month, the person steps to the current month to see the limits.

Nobody was asked about these details:

- When the default currency has changed, the form shows the stored limit with its own currency. A save that does not touch the limit keeps it. A changed amount is saved in the default currency of that moment, and the form says so. To use the same number in the new currency, the person removes the limit first.
- "The current month" follows the time zone of the API, as "today" does for recurring transactions (T-157).

## How it works

**Setting a limit.** The form of a main expense category has the optional field "Monthly limit" ("Місячний ліміт") in the default currency. A text next to it says that only expenses in this currency count. An empty field means no limit. The field is not there for income and for a category with a parent. When a category with a limit gets a parent, the form warns that the save removes the limit.

**Reading it.** In the view by category of the current month, the row of a category with a limit adds "UAH 1,200.00 left of UAH 5,000.00" or "UAH 300.00 over the limit of UAH 5,000.00". The subcategories are included, as in the total. At exactly the limit, nothing is left and the limit is not exceeded. In any other month the row looks as today.

**Another default currency.** The row says "Limit set in UAH" and compares nothing, so 5,000 UAH never become 5,000 USD. When the person returns to UAH, the comparison is back.

**Changes of categories.** A category that becomes a subcategory loses its limit, and it does not come back when the category returns to the top level. A subcategory can move to the top level and get a limit in one save. A delete removes the limit with the category. Subcategories and transactions that move into a category with a limit count there from then on.

**Existing data.** No category has a limit until the person sets one. No transaction and no total changes.

## Architecture impact

None for the structure. The limit is a property of a category, stored by the API, and the comparison is calculated in the API next to the total of the category. The slices `categories-manage` and `transactions-by-category` get more to show. No layer, slice, port or dependency is added.

## Stories

| Story | Result | Depends on |
|---|---|---|
| `01-limit-in-the-api` | The API stores, returns and removes the monthly limit of a category | none |
| `02-limit-in-the-category-form` | A person sets, changes and removes the limit in the form of a category | `01-limit-in-the-api` |
| `03-left-in-the-view-by-category` | The view by category of the current month says what is left or over | `01-limit-in-the-api`, `02-limit-in-the-category-form` |
