# Tasks

Story: #405

Files that change:

- `apps/api/src/modules/analytics/analytics.repository.ts`, `apps/api/test/integration/analytics-cache.integration.spec.ts`, `apps/api/AGENTS.md`
- `packages/shared/core/src/primitives/money/format-amount.ts` and its test, `packages/typescript-config/base.json`
- `packages/features/src/analytics/ui/`: `DashboardSummary.module.scss`, `DashboardTopCategories.module.scss`, `DashboardBreakdown.module.scss`, `DashboardTrend.module.scss`, `DashboardDailySpending.module.scss`, `bar-chart/bar-chart-style.ts`, the components and the tests of `dashboard-trend/` and `dashboard-daily-spending/`
- `packages/features/src/transactions-by-category/ui/ByCategoryAccordion.module.scss`
- `apps/e2e/src/specs/large-totals.spec.ts` (new)
- `docs/specs/dashboard/spec.md`, `docs/specs/transactions/spec.md`, and this folder

## Proof of each behaviour

| Item | Proof |
|---|---|
| B1 | `analytics-cache.integration.spec.ts` (the five reads of the cards), `format-amount.test.ts` (every digit), `DashboardTrendContent.test.tsx` and `DashboardDailySpendingContent.test.tsx` (the tooltips), `large-totals.spec.ts` (the cards and the tooltips on the screen) |
| B2 | `analytics-cache.integration.spec.ts` (the totals by category), `format-amount.test.ts`, `large-totals.spec.ts` (the list on the screen) |
| A1 | the tests of 1.1 to 1.4: the red run before 1.5 and the green run after it, both in the PR body |
| A2 | 4.3 |

## 1. The API

Add a `describe` "totals above the largest amount" to `analytics-cache.integration.spec.ts`: it goes through HTTP and has `registerCurrencyUser`, `createCategory` and `createTransaction`. Compare exact strings, never numbers. `createCategory` needs an optional `parentId` for 1.4. Keep the output of the red run: it answers 500 because of `numeric field overflow`.

- [x] 1.1 Test, "Totals above the largest amount": both expenses on one day; one case for each of `summary`, `top-categories`, `breakdown`, `trend`, `daily-spending`, so that each query is seen to fail by itself. Check `totalExpense` where the answer has it.
- [x] 1.2 Test, "Income and a positive net above the largest amount": `summary` and `trend`.
- [x] 1.3 Test, "Only the total of all categories is above the largest amount": `top-categories` and `breakdown`.
- [x] 1.4 Test, "The total of a category with subcategories": `by-category`.
- [x] 1.5 In `analytics.repository.ts`, cast totals to a precision of their own, `numeric(38, 2)`: name the constants after a total, not after one amount. Use `moneyCast()` also for the three casts that `getMonthlySummary` writes out. The scale stays 2, so an empty sum is still `0.00`. No column, DTO or migration changes.
- [x] 1.6 `apps/api/AGENTS.md`, the line about money columns: a sum is cast wider than the column, because a total can exceed one amount.

## 2. Every digit on the screen

`formatAmount` converts the string with `Number()`, which rounds from about 90 trillion on (`99999999999999.99` becomes `…99.98`).

- [x] 2.1 Tests in `format-amount.test.ts`: `99999999999999.99` and `-99999999999999.99` in `en`, and the first one in `uk`, keep every digit. Red first. The existing tests stay as they are, the one for `not-a-number` included.
- [x] 2.2 Pass the string itself to `Intl.NumberFormat.format`, which formats a decimal string exactly; keep the check for a finite number as the guard. The types need `es2023.intl` in `lib` of `packages/typescript-config/base.json`. Narrow with a type guard to `` `${number}` ``, not with `as`.
- [x] 2.3 Tests of the two chart contents: the tooltip shows `$99,999,999,999,999.99` for the amount `99999999999999.99`. Write the expected text literally, not with `formatAmount`. The height of a bar stays a `number`: it is geometry, not an amount that the user reads.

## 3. The screens in a browser

New spec `large-totals.spec.ts` with `accountTest`. Arrange through the import screen with an in-memory JSON file, like `TWO_SUBCATEGORIES_FILE` in `transactions.spec.ts`. Six rows of `999999999999.99` UAH in March 2024: four incomes on different days in one category, and two expenses on one day in category Food, subcategories Market and Bakery. So the income is `UAH 3,999,999,999,999.96`, the expense and the net are `UAH 1,999,999,999,999.98`: all three figures of the summary are large at the same time, which is its widest case. The phone is `PHONE_VIEWPORT` (390 px); a narrow phone of 320 px is checked too, because the requirement holds on every screen width.

Write 3.1 to 3.3 first and run them with `--build` before any style changes; then do 3.4. Where an amount leaves its place, fix the styles and not the test.

- [x] 3.1 Dashboard at 1280×800, 1024×768 (the sidebar becomes static there), 768×1024 (the summary gets three columns there) and on the phone. The income, the expense and the net of the summary, and the row of Food in "Top categories" and in "Expenses by category", show the exact total. Each of these amounts lies inside its card (`checkIsInside`), and no card has side overflow (`checkHasSideOverflow`), because the box of a paragraph can be narrower than its text. The charts "Daily spending" and "Income vs. expense trend" are there; no text starts with "Couldn’t load".
- [x] 3.2 The chart tooltips on the phone, pointed at like in "shows the whole tooltip" of `dashboard.spec.ts`: the trend at March 2024 shows both exact amounts, the daily spending at the day of the expenses shows the exact amount, and each tooltip lies inside its chart.
- [x] 3.3 By category at 1280×800 and on the phone: Food shows the exact total, and its right edge is not beyond the left edge of the link "View Food transactions". Open Food: Market and Bakery each show `UAH 999,999,999,999.99`, inside their row.
- [x] 3.4 The styles. Never shorten an amount, break it in the middle or cut it with an ellipsis.
  - Expected, `DashboardSummary.module.scss`: three equal columns are too narrow for three such amounts at 768 and 1024 px. From `media-m` on, make the row a wrapping flex row (`flex-flow: row wrap`) with `.stat` at `flex: 1 1 0` and `min-width: max-content`: usual amounts keep three equal columns, and a figure that does not fit goes to the next line whole.
  - Always, whether 3.3 is red or not, `.meta` of `ByCategoryAccordion.module.scss`: it has almost no room to spare on a phone. Let it shrink and wrap (`flex-wrap: wrap`, `justify-content: flex-end`, no `flex-shrink: 0`), so the total goes below the count and still ends on the common line.
  - After review rounds 1 and 2: `min-width: max-content` of `.stat` is gone, and the three figures have `white-space: nowrap`. A positive amount has no place to break, but the browser may break a negative one after its minus sign, so without this style the net loses its minus to a line of its own. With it the automatic minimum width of a flex item keeps every figure whole. The break also happened on phones (measured from 280 px to about 336 px), where `min-width` from `media-m` on has no effect. The spec covers a month with expenses only. In the pinned browser the minus broke off at 770 to 962 px and 1026 to 1218 px, not at 768 and 1024 px, so the spec also checks 800 and 1100 px.
  - The total of a category shrinks with its row on a narrow phone, so it ends before the expand arrow. The spec also covers a total with two more digits (`UAH 100,999,999,999,998.99`), for which the values of a category need their second line.
  - As built, for the narrow phone: the font of the three figures shrinks with the card when its content is narrower than about 308 px. The category name and its values go on two lines when the name would get less than 64 px. A tooltip that is wider than the plot moves over the axis, to the left, instead of wrapping.
  - Only when 3.1 or 3.2 is red there: `.values` of `DashboardTopCategories.module.scss` and `DashboardBreakdown.module.scss` (wrap in the same way), and the tooltip in `bar-chart-style.ts` (let its text wrap between the name and the amount, with a width limit).
- [x] 3.5 `dashboard.spec.ts`, the by-category tests of `transactions.spec.ts` and `visual.spec.ts` are green with no changed baseline: usual amounts look as before.
- [x] 3.6 Visual QA as `docs/ai/knowledge/visual-qa.md` says: both screens with these totals, the chart tooltips on a phone included, both themes, both sizes, `en` and `uk`.

## 4. Docs, archive and gates

- [x] 4.1 Apply the two deltas to `docs/specs/dashboard/spec.md` (after "The cards show the figures of the range") and `docs/specs/transactions/spec.md` (after "The view by category shows what every category adds up to").
- [x] 4.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-dashboard-category-total-overflow/`.
- [x] 4.3 `pnpm gates` is green on the last commit of the branch.
- [ ] 4.4 PR body: the red and the green run of section 1 (A1), the last line of 4.3, the result of 3.1 to 3.5, and the knowledge delta (`apps/api/AGENTS.md`).
