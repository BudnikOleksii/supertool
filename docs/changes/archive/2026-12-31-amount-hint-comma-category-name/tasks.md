# Tasks

Story: #453

Files that change:

- `apps/money-tracker/messages/uk/`: `transaction-form.json`, `recurring-transaction-form.json`
- `packages/entities/src/category/ui/CategoryPicker.module.scss`, `packages/entities/AGENTS.md`
- `apps/storybook/src/stories/CategoryPicker.stories.tsx`
- `apps/e2e/src/specs/`: `transactions.spec.ts`, `recurring-transaction-form.spec.ts`, and helpers in `src/support/` that both use; `categories.spec.ts` now imports `createCategory` from there
- `docs/specs/`: `transactions`, `recurring-transactions`, `categories`, and this folder

The English messages, the code of the two forms and `apps/e2e/baselines/` do not change.

## Proof of each item

| Item | Proof |
|---|---|
| B1, the hint | `transactions.spec.ts` (1.1), `recurring-transaction-form.spec.ts` (1.2). The unit tests of the forms use messages of their own, so only the browser shows the real hint |
| B1, both marks are accepted | existing: `TransactionForm.test.tsx`, `RecurringTransactionForm.test.tsx` and the tests of the four create and update actions, unchanged |
| B2 | `transactions.spec.ts` (2.1, 2.3), `recurring-transaction-form.spec.ts` (2.2) |
| A1 | 1.1, 1.2 |
| A2 | 2.1, 2.2 |
| A3 | 3.2; CI job `e2e` (`visual.spec.ts`) |
| A4 | 4.3 |

## 1. The hint of the amount

- [x] 1.1 Test in `transactions.spec.ts`, then the message: the amount field, found by its label, has the placeholder `0.00` on `/transactions/new` and `0,00` on `/uk/transactions/new`. Change `amountPlaceholder` in `messages/uk/transaction-form.json`.
- [x] 1.2 The same in `recurring-transaction-form.spec.ts` for `/transactions/recurring/new` and `/uk/transactions/recurring/new`, then `messages/uk/recurring-transaction-form.json`.

## 2. The long name

The style is in `design.md`. The tests use the account of the test and make the categories through the UI: a main category and a subcategory of it, once with names of several words and once with names of 100 letters without a space. Together they do not fit the field on a desktop either; the test checks this first by the height of the field, which is more than 40 px.

- [x] 2.1 Test in `transactions.spec.ts`, on a desktop and on a phone (`VIEWPORT_BY_NAME`), then the style: choose the subcategory in the form of a new transaction. With the list closed (`aria-expanded` is `false`), with the pointer on the field and again with the focus moved to it by Tab:
  - the element of the text shows exactly `<main> / <sub>`, has no side overflow (`checkHasSideOverflow`), and is inside the field (`checkIsInside`, `checkIsTextInsideContentBox`);
  - the arrow is inside the field and does not overlap the text, and the page has no sideways scroll;
  - the accessible name of the `combobox` is exactly `Category, <main> / <sub>`.

  Then ArrowDown opens the list, and it does not overlap the field. The test fails on the style of today.
- [x] 2.2 The same check of the closed field in `recurring-transaction-form.spec.ts`, in both sizes.
- [x] 2.3 Test in `transactions.spec.ts`: on a phone, choose the same category in the filter of the list. The whole name is inside the field and the page has no sideways scroll.
- [x] 2.4 A field with a short name keeps its look. The existing tests "the look of the form" in both spec files check the height of 40 px and stay unchanged and green.
- [x] 2.5 `CategoryPicker.stories.tsx`: a story `LongName` with `isFormField` and a chosen subcategory whose name does not fit in 360 px. The `play` function checks that the text has no side overflow and that the field is higher than 40 px.

## 3. What a user sees

- [x] 3.1 Visual QA as `docs/ai/knowledge/visual-qa.md` says: both forms and the filter with a long and a short name, closed and open, in both themes and both sizes; both forms in Ukrainian with an empty amount.
- [x] 3.2 `src/specs/visual.spec.ts` is green, and `git diff --stat origin/main -- apps/e2e/baselines` prints nothing: no baseline shows a form or a chosen category.

## 4. Docs, archive and gates

- [x] 4.1 `packages/entities/AGENTS.md`, the line of `CategoryPicker`: a long name wraps and the field grows; it is never cut.
- [x] 4.2 Apply the three deltas to `docs/specs/` and move this folder to `docs/changes/archive/<YYYY-MM-DD>-amount-hint-comma-category-name/`.
- [x] 4.3 `pnpm --filter @supertool/e2e test:e2e --build` is green for `src/specs/transactions.spec.ts` and `src/specs/recurring-transaction-form.spec.ts`, and `pnpm gates` is green on the last commit of the branch.
