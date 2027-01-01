# Tasks

Story: #506

The API and the messages need no change: a date has no text of its own, `formatTransactionDate` writes it in the language of the user. Every test is red before its code, except where a line says that it only guards what is there.

## Proof of each behaviour

Short names: `list` is `packages/features/src/transactions-list/ui/transaction-list-server/TransactionList.test.tsx`, `e2e` is `apps/e2e/src/specs/transactions.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `list` (1.1); `e2e` (2.1: both directions, through the real switch) |
| B2 | `list` (1.1 in English, 1.2 in Ukrainian) |
| B3 | `list` (1.3); `e2e` (2.1) |
| B4 | `list` ("renders a flat list with no date headers when sorted by amount", which exists); `e2e` (2.1, before the switch is on) |

Acceptance criteria: A1 is the table. A2 is 1.1 and 2.1, A3 is 1.2 and 2.2, A4 is 2.2 and 3.1, A5 is 3.2 with the CI job `e2e`, A6 is 4.2.

## 1. The rows (`packages/features/src/transactions-list/ui`)

- [x] 1.1 `list`: two transactions, `2024-12-31` and `2023-12-31`, sorted by amount with all months on. Inside its own row (`within` the list item of each amount) the first shows `Dec 31, 2024` and the second `Dec 31, 2023`, each once. Write the dates as literals, not with `formatTransactionDate`.
      Code: `TransactionListServer` gives `isAllMonths` to `TransactionList`, and `TransactionList` tells `TransactionCard` to show its date only in the flat list of all months. `TransactionCard` already has `formattedDate`.
- [x] 1.2 `list`: the same list with the locale `uk`: the row shows `31 груд. 2024 р.`.
- [x] 1.3 `list`: all months on, sorted by date, two transactions on one date: the date is on the page once, and in no list item. This guards what is there; it must stay green.
- [x] 1.4 The existing tests of `list` and of `TransactionCard.test.tsx` get the new prop with the value of one month, and keep their meaning.
- [x] 1.5 The look: the date stands in the line of the amount, after the type badge, as `body-s` in `--on-surface-variant`. The second line already holds the category and the note in this style, and a date between them would be hard to find. The line wraps, so on a phone the date goes below the amount. Do not set `white-space: nowrap`: a date wider than the space beside the actions has to wrap and not run under them.

## 2. e2e (`transactions.spec.ts`, own accounts only)

- [x] 2.1 Import two rows, `12/31/2024` and `12/31/2023`, with different amounts. Open December 2024 sorted by amount: its row has no date. Turn "All months" on: each row has its own date with its year, in the order of the amounts. Choose "Ascending": the rows change their order and keep their dates. Choose the sort by date: each date stands once, above its group, and no row has one.
- [x] 2.2 360 px wide (`NARROW_PHONE_VIEWPORT`), in English and in Ukrainian, all months sorted by amount, one transaction with an amount of five digits before the decimal mark, a category with a parent and a note of several words. With `support/element-box.ts`: the date is inside its row and has no side overflow; its box overlaps none of the amount, the type, the category, the note, the checkbox and the three actions; the document does not scroll sideways. Wait for the fonts first, as the test of the header does.
- [x] 2.3 Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts`.

## 3. Visual QA

- [x] 3.1 Look at the list as `docs/ai/knowledge/visual-qa.md` says, in both themes, on a desktop and at 360 px, in both languages. Capture the phone at 360 px for the pull request.
- [x] 3.2 Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/visual.spec.ts`. No file in `apps/e2e/baselines/` changes: the baseline of the list is one month sorted by date.

## 4. Archive and gates

- [x] 4.1 Apply the delta to `docs/specs/transactions/spec.md`, then move this folder to `docs/changes/archive/<YYYY-MM-DD>-all-months-amount-row-dates/`.
- [x] 4.2 While working: `pnpm turbo run test --filter=@supertool/features --force`. At the end, `pnpm gates` is green in the last commit of the branch.
