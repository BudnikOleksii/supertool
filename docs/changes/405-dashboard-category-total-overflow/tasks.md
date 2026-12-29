# Tasks

Story: #405

Files that change:

- `apps/api/src/modules/analytics/analytics.repository.ts`, `apps/api/test/integration/analytics-cache.integration.spec.ts`, `apps/api/AGENTS.md`
- `packages/shared/core/src/primitives/money/format-amount.ts` and its test, `packages/typescript-config/base.json`
- `packages/features/src/analytics/ui/`: the tests of `dashboard-trend/` and `dashboard-daily-spending/`, `DashboardSummary.tsx` and its SCSS when 3.3 needs them
- `packages/features/src/transactions-by-category/ui/ByCategoryAccordion.module.scss`
- `apps/e2e/src/specs/large-totals.spec.ts` (new)
- `docs/specs/dashboard/spec.md`, `docs/specs/transactions/spec.md`, and this folder

## Proof of each behaviour

| Item | Proof |
|---|---|
| B1 | `analytics-cache.integration.spec.ts` (the five reads of the cards), `format-amount.test.ts` (every digit), `DashboardTrendContent.test.tsx` and `DashboardDailySpendingContent.test.tsx` (the tooltips), `large-totals.spec.ts` (the cards on the screen) |
| B2 | `analytics-cache.integration.spec.ts` (the totals by category), `format-amount.test.ts`, `large-totals.spec.ts` (the list on the screen) |
| A1 | the tests of 1.1 to 1.4: the red run before 1.5 and the green run after it, both in the PR body |
| A2 | 4.3 |

## 1. The API

Add a `describe` "totals above the largest amount" to `analytics-cache.integration.spec.ts`: it goes through HTTP and has `registerCurrencyUser`, `createCategory` and `createTransaction`. Compare exact strings, never numbers. `createCategory` needs an optional `parentId` for 1.4. Keep the output of the red run: it answers 500 because of `numeric field overflow`.

- [ ] 1.1 Test, "Totals above the largest amount": both expenses on one day; one case for each of `summary`, `top-categories`, `breakdown`, `trend`, `daily-spending`, so that each query is seen to fail by itself. Check `totalExpense` where the answer has it.
- [ ] 1.2 Test, "Income and a positive net above the largest amount": `summary` and `trend`.
- [ ] 1.3 Test, "Only the total of all categories is above the largest amount": `top-categories` and `breakdown`.
- [ ] 1.4 Test, "The total of a category with subcategories": `by-category`.
- [ ] 1.5 In `analytics.repository.ts`, cast totals to a precision of their own, `numeric(38, 2)`: name the constants after a total, not after one amount. Use `moneyCast()` also for the three casts that `getMonthlySummary` writes out. The scale stays 2, so an empty sum is still `0.00`. No column, DTO or migration changes.
- [ ] 1.6 `apps/api/AGENTS.md`, the line about money columns: a sum is cast wider than the column, because a total can exceed one amount.

## 2. Every digit on the screen

`formatAmount` converts the string with `Number()`, which rounds from about 90 trillion on (`99999999999999.99` becomes `…99.98`).

- [ ] 2.1 Tests in `format-amount.test.ts`: `99999999999999.99` and `-99999999999999.99` in `en`, and the first one in `uk`, keep every digit. Red first. The existing tests stay as they are, the one for `not-a-number` included.
- [ ] 2.2 Pass the string itself to `Intl.NumberFormat.format`, which formats a decimal string exactly; keep the check for a finite number as the guard. The types need `es2023.intl` in `lib` of `packages/typescript-config/base.json`. Narrow with a type guard to `` `${number}` ``, not with `as`.
- [ ] 2.3 Tests of the two chart contents: the tooltip shows `$99,999,999,999,999.99` for the amount `99999999999999.99`. Write the expected text literally, not with `formatAmount`. The height of a bar stays a `number`: it is geometry, not an amount that the user reads.

## 3. The screens in a browser

New spec `large-totals.spec.ts` with `accountTest`. Arrange through the import screen with an in-memory JSON file, like `TWO_SUBCATEGORIES_FILE` in `transactions.spec.ts`: two expenses of `999999999999.99` UAH in March 2024, category Food, subcategories Market and Bakery.

- [ ] 3.1 Dashboard at 1280×800, 768×1024 and 412×839: the expense and the net of the summary, the row of Food in "Top categories" and in "Expenses by category" show the exact total; each of these amounts lies inside its card (`checkIsInside`); the charts "Daily spending" and "Income vs. expense trend" are there; no text starts with "Couldn’t load".
- [ ] 3.2 By category at 1280×800 and 412×839: Food shows the exact total, and its right edge is not beyond the left edge of the link "View Food transactions".
- [ ] 3.3 Run the spec with `--build`. Where an amount leaves its place, fix the styles and not the test. Expected: `.meta` of `ByCategoryAccordion.module.scss` is too wide for a phone; let it shrink and wrap (`flex-wrap: wrap`, `justify-content: flex-end`, no `flex-shrink: 0`), so the total goes below the count and still ends on the common line. If a figure of the summary leaves its column, give it `overflow-wrap: anywhere`. Never shorten an amount or cut it with an ellipsis.
- [ ] 3.4 The by-category tests of `transactions.spec.ts` and `visual.spec.ts` are green with no changed baseline: usual amounts look as before.
- [ ] 3.5 Visual QA as `docs/ai/knowledge/visual-qa.md` says: both screens with these totals, both themes, both sizes, `en` and `uk`.

## 4. Docs, archive and gates

- [ ] 4.1 Apply the two deltas to `docs/specs/dashboard/spec.md` (after "The cards show the figures of the range") and `docs/specs/transactions/spec.md` (after "The view by category shows what every category adds up to").
- [ ] 4.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-dashboard-category-total-overflow/`.
- [ ] 4.3 `pnpm gates` is green on the last commit of the branch.
- [ ] 4.4 PR body: the red and the green run of section 1 (A1), the last line of 4.3, the result of 3.1 to 3.4, and the knowledge delta (`apps/api/AGENTS.md`).
