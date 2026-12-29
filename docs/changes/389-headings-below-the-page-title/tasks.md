# Tasks

Story: #389

Read `design.md` first. Scenario names refer to `specs/navigation/spec.md`. Only tags change: no text, style or message file.

Files that change (tests are next to them):

- `packages/shared/ui/src/accordion/Accordion.tsx`, `apps/storybook/src/stories/Accordion.stories.tsx`
- `packages/features/src/analytics/ui/Dashboard{Summary,TopCategories,Breakdown,DailySpending,Trend,RecentTransactions}.tsx`
- `packages/features/src/transactions-list/ui/transaction-list-server/{TransactionEmptyState,TransactionError}.tsx`
- `packages/features/src/transactions-by-category/ui/{ByCategoryAccordion,CategoryDetailList}.tsx`
- `packages/features/src/categories-manage/ui/CategoryTree.tsx`
- `packages/features/src/recurring-transactions-list/ui/recurring-transaction-list-server/RecurringTransactionMessage.tsx`
- `apps/e2e/src/support/heading-levels.ts` (new), `apps/e2e/src/specs/{page-structure,dashboard,categories,import,onboarding}.spec.ts`
- docs: section 5

## Proof of each behaviour

| Behaviour | Test file | Tasks |
|---|---|---|
| B1 | `packages/features/src/analytics/ui/Dashboard{Summary,TopCategories,Breakdown,DailySpending,Trend,RecentTransactions}.test.tsx` | 1.1 |
| B2 | `packages/features/src/transactions-list/ui/transaction-list-server/{TransactionEmptyState,TransactionError}.test.tsx`, `packages/features/src/transactions-by-category/ui/{ByCategoryAccordion,CategoryDetailList}.test.tsx` | 1.2, 1.3 |
| B3 | `packages/features/src/analytics/ui/DashboardSummary.test.tsx`, `packages/features/src/transactions-by-category/ui/ByCategoryAccordion.test.tsx` | 2.1, 2.3 |
| B4 | `apps/e2e/src/specs/{page-structure,import,onboarding}.spec.ts` for the pages with data; the tests of B1 and B2, `packages/features/src/categories-manage/ui/CategoryTree.test.tsx` and `packages/features/src/recurring-transactions-list/ui/RecurringTransactionListServer.test.tsx` for the other states | 1.4, 2.2, 3.1 to 3.4 |

## 1. The titles (B1, B2)

In each step change the assertions first (`getByRole('heading', { level: 2, name })` in place of `getByText` for the title), see them fail, then add `tag="h2"` and keep the variant.

- [ ] 1.1 The six cards of the dashboard: the title with data, in the error state and in every empty state. `DashboardSummary` has no title with data; only its two states change.
- [ ] 1.2 `TransactionEmptyState` (all three texts: `empty`, `noMatches`, `noSearchMatches`) and `TransactionError`.
- [ ] 1.3 `ByCategoryAccordion` (`empty`, `noCurrency`, `error`) and `CategoryDetailList` (`detail.empty`, `detail.error`).
- [ ] 1.4 `RecurringTransactionMessage` (`empty`, `noMatches`, `error`), tested in `RecurringTransactionListServer.test.tsx`. The page "Recurring" is on `main`, so B4 holds for it.

## 2. The amounts and the rows of an accordion (B3, B4)

- [ ] 2.1 `DashboardSummary` with data: the three amounts are shown and the card has no heading. Then `tag="p"` on the three amounts.
- [ ] 2.2 `Accordion.test.tsx`: the default stays an `h3`; with `headerTag="h2"` the trigger is in a heading of level two; with `headerTag="div"` there is no heading and the button still opens its content. Then add `headerTag` to `AccordionTrigger` (`design.md`), and a story with `headerTag="h2"`. In `CategoryTree.test.tsx` a main category is a heading of level two; then pass `headerTag="h2"` in `CategoryTree`.
- [ ] 2.3 `ByCategoryAccordion.test.tsx`: with data and with the parent opened, the totals of the parent, of its subcategory and of the category without subcategories are shown, and the view has no heading. Then pass `headerTag="div"`. The tests that find the row by its button stay as they are.

## 3. The list of headings in the browser (B4, A2)

- [ ] 3.1 `apps/e2e/src/support/heading-levels.ts`: a function that returns the levels of all headings of the page (`getByRole('heading')`, in the order of the document, not only inside `main`), and a check that the first is 1 and that no level is more than one above the level before it. On a failure it shows the list of levels.
- [ ] 3.2 `page-structure.spec.ts`: that check in every test of `PAGE_LIST`, of `PUBLIC_PAGE_LIST` and of the two edit forms, after the content that streams in is visible. Add the page of one category, opened from the view by category. For the pages with data name what has to be visible first, so that the check cannot pass on a placeholder:
  - `/dashboard?dateFrom=2024-12-01&dateTo=2024-12-31`: the headings are exactly "Dashboard" (1), then "Top categories", "Expenses by category", "Daily spending", "Income vs. expense trend" and "Recent transactions" (2);
  - `/transactions?period=2024-12` and the page of one category: a row of the list;
  - `/transactions/by-category?period=2024-12`: a total ("Category total"); the only heading is the title;
  - `/categories`: a main category as a heading of level two;
  - `/transactions/recurring`: a row of the list.
- [ ] 3.3 `import.spec.ts`, "skips no level in the preview and in the result": already proves the import page with data. Use the helper of 3.1 in place of `getHeadingTagList`, and keep the exact levels 1, 2, 3.
- [ ] 3.4 `onboarding.spec.ts`: the check on the currency step, on the categories step and with the import preview shown, inside tests that exist. In "completes with a currency and the default categories", also on the dashboard without activity.
- [ ] 3.5 Selectors that rely on the old tags: `dashboard.spec.ts` finds the expense total as a heading three times, now by its exact text; `categories.spec.ts` finds the categories with `level: 3` twice, now `level: 2`. `toBeHidden` on the total must still be able to fail: it is visible before the range changes.
- [ ] 3.6 Run each changed spec by hand (`pnpm --filter @supertool/e2e test:e2e --build src/specs/<name>.spec.ts`).

## 4. The look (A3)

- [ ] 4.1 `src/specs/visual.spec.ts` is green with no change in `apps/e2e/baselines/`. Never update a baseline in this story: a difference is a defect of the change.
- [ ] 4.2 The states that no baseline shows (error and empty of each list and card) look the same as on `main`: visual QA as in `docs/ai/knowledge/visual-qa.md`.

## 5. Docs and archive

- [ ] 5.1 `packages/surfaces/AGENTS.md`, rule "Headings": a heading below the title starts at `h2` and skips no level, an amount of money is not a heading, and `page-structure.spec.ts` checks the levels too. `packages/shared/ui/AGENTS.md`: `headerTag` of `AccordionTrigger`, its default, and that the caller picks it from the heading above.
- [ ] 5.2 `docs/modernization/tasks/DEBT-06-design-system-a11y.md` (A5): the verdict of item 29 becomes `done in #389: …` with one line on what changed. Item 28 and all others are done, so the front matter gets `status: done`, and the row of DEBT-06 in `docs/modernization/README.md` ends with `done` in place of the link to the issue.
- [ ] 5.3 Apply the delta to `docs/specs/navigation/spec.md` (A4).
- [ ] 5.4 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-headings-below-the-page-title/`.

## 6. Gates

- [ ] 6.1 `pnpm turbo run test --filter=@supertool/features --force`, and the same for `@supertool/ui` and `@supertool/storybook`.
- [ ] 6.2 `pnpm gates` is green on the last commit of the branch (A6).
