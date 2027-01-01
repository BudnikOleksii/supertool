# Tasks

Story: #521

## Proof of each behaviour

- `api` is the new `apps/api/test/integration/analytics-monthly-limit.integration.spec.ts`. It uses `test/helpers/fixed-date-api.ts` (the clock, `APP_TIME_ZONE` is `Europe/Kyiv`, `startApiWithoutTimer`) and only HTTP requests.
- `service` is `apps/api/src/modules/analytics/analytics.service.spec.ts`.
- `month` is the new `apps/api/src/shared/dates/get-month-date-range.spec.ts`.
- `list` is the new `packages/features/src/transactions-by-category/ui/CategoryTotalList.test.tsx`, with the real message shapes.
- `e2e` is the new `apps/e2e/src/specs/left-of-monthly-limit.spec.ts`, in the real app with the real API, each test with its own account.

| Item | Proof |
|---|---|
| B1 | `api`: the amount left and the limit; `list`: the text; `e2e` |
| B2 | `api`: the amount over; `list`: the text names the amount and the limit; `e2e` |
| B3 | `api`: a total equal to the limit gives `left` with `0.00`; a month without a transaction gives the whole limit |
| B4 | `api`: an expense of a subcategory and one of the last day of the month count; an expense in USD and a recurring transaction whose next date is later in the month do not |
| B5 | `api`: after the default currency became USD the limit is there without a comparison, and back in UAH the comparison is there; `list`: the text |
| B6 | `api`: the previous and the next month, an income category, a subcategory and a category without a limit have `null`; `list`: a row with `null` has no text; `e2e`: the previous month |
| B7 | `api`: strings, `null`, and the whole current month only: a range that starts a day later, ends a day earlier or holds two months has `null`; at `2027-01-31T22:30:00Z`, which is 1 February in Kyiv, February has the comparison and January has not; `month` |
| B8 | `api`: a read, a change, a second read at the same moment, for the limit (set, changed, removed), a transaction and the default currency; `e2e`: the same through the links of the menu, without `goto` or `reload` |
| B9 | `api`: January and February are read at `2027-01-31T21:59:00Z` and again at `2027-01-31T22:01:00Z`, less than the five minutes of the cache later; `service`: a totals query that began before the turn of the month and ended after it is not served afterwards |
| A2 | `e2e` |
| A3, A4 | `api` |
| A5 | `api`: the exact amounts of A3 and A4; the difference is calculated in SQL, and the browser only formats strings; review |
| A6 | `e2e`, 360 pixels wide, in English and Ukrainian |
| A7 | `list`: the name of the button holds the category and the text; in a row without subcategories both are in the same row; `e2e`: the name of the button |
| A8 | CI jobs `i18n-parity` and `client-drift` |
| A9 | the new `apps/storybook/src/stories/CategoryTotalList.stories.tsx`; visual QA (`docs/ai/knowledge/visual-qa.md`) |
| A10 | `pnpm gates` |

## Decisions

- **The answer.** Every node of `by-category` gets the required field `monthlyLimit`: `null`, or `{ amount, currency, comparison }`. `comparison` is `null` when the limit has another currency than the totals, otherwise `{ result: 'left' | 'over', amount }` with an amount that is never negative. So the browser has no sign to read or to remove. `null` means "nothing to say about a limit": there is none, or the range is not the current month. The descriptions in the OpenAPI document say so.
- **The API alone decides which month is the current one.** The browser shows what is in the answer. It does not compare the month of the page with a date of its own, which can be in another time zone.
- **The key of the cache says whether the answer holds limits.** The service reads the clock once, at the start of the request, and decides there. An answer with limits is stored under its own endpoint name, `by-category-with-limits`. A month that has ended is then asked for under the other name, and so is a month that has begun. A shorter life of the entry would not be enough: a query can begin before the turn of the month and end after it. The keys of the other endpoints stay as they are.
- **The clock and the time zone are read in `AnalyticsScopeService`**, next to the default currency. `AnalyticsService` already has three dependencies, the most that `max-params` allows, so `ENV` has no place in its constructor.
- **The difference is calculated in SQL** next to the total, with the same sum, as `numeric`, and cast to text by `moneyCast`. The repository gets from the service whether it has to answer with limits.
- **The rows move out of `ByCategoryAccordion`** into the public component `ui/CategoryTotalList.tsx`, which gets the categories, the currency, the period and the locale, and uses `useTranslations`. Storybook cannot render `ByCategoryAccordion`, which is an async server component with a request. This is the same split as `CategoryList` and `CategoryTree`. The new file needs no `'use client'`.
- **The text is a line of its own** under the name and the total, inside the summary of the row, so it is a part of the name of the button. It may wrap and takes no width from the total. It has no `aria-label`, which would replace the amounts for a screen reader. "Over" may have the colour of an error in addition to the words.
- **Texts.** English: "{amount} left of {limit}", "{amount} over the limit of {limit}", "Limit set in {currency}". Ukrainian: "Залишилось {amount} з {limit}", "Понад ліміт на {amount} (ліміт {limit})", "Ліміт встановлено в {currency}".

## Implementation

Each step starts with its failing test.

- [ ] 1. `apps/api/src/shared/dates/get-month-date-range.ts`: the first and the last day of the month of a `YYYY-MM-DD` date, without a time zone of the process. Tests: `month`, with 31, 30, 28 and 29 days and December.
- [ ] 2. `dtos/by-category-node.dto.ts` and the DTOs of the limit and the comparison (`result` with a name in `OPENAPI_ENUM_NAME`). `getByCategoryTotals` answers with `monthlyLimit` by the decisions above: `null` for every node when the service does not ask for limits. Update the callers in `analytics-by-category.integration.spec.ts`.
- [ ] 3. `getByCategory` of `analytics.service.ts`: `ENV` is injected into the new `analytics-scope.service.ts`; the clock is read once; limits are asked for when `dateFrom` and `dateTo` are the range of the month of `getDateInTimeZone`; the endpoint name of the cache key. Tests: `service`, with a fake clock. Update the places that build the service by hand.
- [ ] 4. `api`: every row of the table that names it, with A3 (limit 0.30, expenses 0.10 and 0.20) and A4 (two expenses of 999999999999.99, limit 999999999999.99).
- [ ] 5. `pnpm generate:client`. Add `monthlyLimit` to the nodes in the tests of `packages/features` and `packages/surfaces` that `pnpm type-check` names.
- [ ] 6. Move the rows to `ui/CategoryTotalList.tsx` without a change of what is shown. `ByCategoryAccordion` keeps the request and the messages for an error, no currency and no categories. The styles and the private directory `by-category-accordion/` go with the rows, under the name of the new file. `ByCategoryAccordion.test.tsx` keeps its cases.
- [ ] 7. The three texts in `apps/money-tracker/messages/{en,uk}/transactions-by-category.json`, and in the messages of the tests that render them.
- [ ] 8. The line of the limit in a top-level row: what is left, over, another currency, nothing for `null`. `toHierarchyNode` passes `monthlyLimit` on. Subcategories get no line. Tests: `list`.
- [ ] 9. `CategoryTotalList.stories.tsx`: one row with something left, one over the limit, one with another currency, and one without a limit, with and without subcategories.
- [ ] 10. `e2e`:
  - Create a category with a limit in the form, record an expense of today below it, open the view from the menu and read what is left. Record another one that exceeds the limit and read by how much. "Previous month" shows the row without a text about a limit (A2).
  - With the view opened before each change: change the limit, then the default currency in the settings and back, and open the view from the menu each time, without `goto` or `reload` (B5, B8).
  - 360 pixels wide, in both languages, in the current month: a category with two subcategories of 999999999999.99 each and the limit 999999999999.99 (over), a category without subcategories and without an expense with the same limit (left), and one without a limit. The text lies inside its row and ends before the link to the transactions, also when it wraps; the page does not scroll sideways; the totals end on the same vertical line (A6). `large-totals.spec.ts` and `support/element-box.ts` have the measurements; `checkIsOnOneLine` is for the totals, not for the text.
  - The name of the button of the category with subcategories holds the category and the text (A7).
- [ ] 11. Run `large-totals.spec.ts`, `transactions.spec.ts` and `visual.spec.ts`. The screen is one of the visual baselines, and no baseline changes.
- [ ] 12. Visual QA of the view in both themes, on a wide screen and on a phone, also in Ukrainian.
- [ ] 13. Living docs: the entry `transactions-by-category/` in `packages/features/AGENTS.md` (`ui/CategoryTotalList`, public for its story; the limit comes from the API, which decides about the month) and `apps/api/AGENTS.md` (the comparison belongs to the current month, so the cache key of `by-category` says whether the answer holds limits).
- [ ] 14. Archive the change folder (`docs/sdd/spec.md` §9.3).
- [ ] 15. `pnpm gates`.
