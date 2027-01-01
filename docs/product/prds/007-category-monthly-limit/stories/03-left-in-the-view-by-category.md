# The view by category says what is left of a monthly limit

Depends on: 01-limit-in-the-api, 02-limit-in-the-category-form

## What

In the current month, the view by category says for each category with a monthly limit how much is left, or by how much the limit is exceeded. The API compares, so the numbers stay exact. Every other month and every category without a limit look as today.

## Behaviour

1. When the view shows the current month, the row of a main expense category with a limit in the default currency says what is left and the limit, for example "UAH 1,200.00 left of UAH 5,000.00" ("залишилось … з …" in Ukrainian).
2. When the total is higher than the limit, the row says by how much, for example "UAH 300.00 over the limit of UAH 5,000.00" ("понад ліміт на …"). The difference does not depend on colour alone.
3. When the total is exactly the limit, the row says that 0.00 is left. Without a transaction in the month, the whole limit is left.
4. What is compared is the total of the row: the transactions of the category and its subcategories in the default currency, also those dated later in the month. Expenses in other currencies and recurring payments that are still to come do not count.
5. When the limit has another currency than the default one, the row of the current month says in which currency it is set, for example "Limit set in UAH", and compares nothing. When the user returns to that currency, the comparison is back.
6. In a past or a future month no row says anything about a limit. Rows of income, of subcategories and of categories without a limit never do.
7. The API answers with the limit, its currency and the amount left or over, as strings, in the answer that holds the totals by category. It does so only when the requested range is the whole current month in the time zone of the API, and it says "no limit" with `null`, not with 0.
8. After a limit, a transaction or the default currency was changed, the view shows the new result when it is opened next, without a reload.
9. When a new month begins, the month that has ended shows no comparison any more, also when its totals were read shortly before. The month that has begun shows the comparison at once, also when its totals were read while it was still the next month.

## Acceptance criteria

1. Each behaviour has a test. Behaviours 3 to 7 and 9 are tested in the API, with a clock that the test sets.
2. An e2e test sets a limit in the form, records an expense of today below it, and reads what is left. It then records another one that exceeds the limit and reads by how much. In the previous month the row says nothing about a limit.
3. A test with a limit of 0.30 and expenses of 0.10 and 0.20 finds that 0.00 is left.
4. A test with a total of 1999999999999.98 and the limit 999999999999.99 finds 999999999999.99 over the limit.
5. No amount is added, subtracted or compared as a `number`, in the API or in the browser.
6. On a phone 360 pixels wide, the text with the largest amounts lies inside its row, does not cover the link to the transactions, and the page does not scroll sideways, in both languages. The totals still end on the same vertical line.
7. A screen reader gets the text together with the name of the category.
8. Every new text is in `messages/en` and `messages/uk`, and the generated client is up to date.
9. The stories in Storybook show a row with something left, one over the limit and one with another currency. The view was looked at in both themes, on a wide screen and on a phone.
10. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- The dashboard, the page of one category and the list of categories: they do not show a limit.
- Past months, alerts, planned recurring payments and a mark for expenses in other currencies: not planned.
- The month on which the view opens. It is still the month of the last transaction.

## Notes

- Capability: `docs/specs/transactions/spec.md`, the requirements about the view by category.
- No risky path of `afk.config.json` is touched.
- The totals come from `getByCategoryTotals` in `apps/api/src/modules/analytics/analytics.repository.ts`, which already includes subcategories and counts only the default currency.
- `getDateInTimeZone` with `APP_TIME_ZONE` gives the current day of the API (T-157).
- Trap for behaviour 9: the answer is cached for five minutes (`ANALYTICS_CACHE_TTL_MS`) under a key made of the dates and the currency. An answer with a comparison must not outlive its month, and an answer for the next month without one must not be served after that month has begun.
- A change of a category or a transaction clears that cache, and the currency is part of its key.
- The row of a category with subcategories is the button that opens it (`ByCategoryAccordion.tsx`), so a text inside it becomes a part of the name of the button.
- The visual baselines show December 2024 and seeded categories without limits, so they should not change.
