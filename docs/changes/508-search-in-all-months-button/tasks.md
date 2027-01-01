# Tasks

Story: #508

The API and the address do not change. The empty result gets one more link, built by `buildListQuery`. All tests are red before their code.

## Proof of each behaviour

Short names: `empty` is `packages/features/src/transactions-list/ui/transaction-list-server/TransactionEmptyState.test.tsx`, `e2e` is `apps/e2e/src/specs/transactions.spec.ts`.

| Behaviour | Proof |
|---|---|
| B1 | `empty` (1.1); `apps/money-tracker/src/i18n/all-months-messages.test.ts` (the texts, 1.3); `e2e` (2.1, 2.3) |
| B2 | `empty` (1.1, a type alone and a category alone); `e2e` (2.2, 2.3) |
| B3 | `empty` (1.1, the whole address from page 2); `e2e` (2.2) |
| B4 | `e2e` (2.1, 2.2: the switch off after the button opens March 2024) |
| B5 | `empty` (1.2) |
| B6 | `empty` (1.2, a search, filters and nothing at all) |
| B7 | `empty`: the existing tests with the addresses of "Clear search" and "Clear filters", in one month and in all months; their expected addresses do not change |

Acceptance criteria: A1 is the table. A2 is 2.1, A3 is 1.1 and 2.2, A4 is 2.1 (keyboard) and 2.3 (360 px), A5 is 1.3 with the CI job `i18n-parity`, A6 is 4.2.

## 1. The button (`packages/features/src/transactions-list`)

- [ ] 1.1 `getEmptyState` in `model/get-empty-state.ts` also returns the query of all months when one month is shown and a search, a type or a category is set: `buildListQuery` with `isAllMonths: true` and `FIRST_PAGE`, everything else of `params` as it is. `TransactionEmptyState.tsx` renders it as a `Button` with `component={Link}` and `variant="outline"`, after the clear link. Tests in `empty`, each from page 2 with the whole `href`:
  - a search, a type, a category and a sort together: `period`, `allMonths=true`, both sort parameters, the type, the category and the search, and no `page`;
  - a type alone and a category alone: the link stands beside "Clear filters" and keeps the filter and the sort.
- [ ] 1.2 No button in the other cases. Tests in `empty`: a month without a search and a filter has no link (the existing test); with `isAllMonths`, a search and a filter each have the clear link only, and no search and no filter have no link.
- [ ] 1.3 One key `searchInAllMonths` at the top level of `transactions-list.json`, used beside both clear links: "Search in all months" / "Шукати в усіх місяцях". Add both exact texts to `all-months-messages.test.ts`. The other texts stay. Add the key to `packages/surfaces/src/transactions/ui/test-support/messages.ts`, because a screen test there renders this empty result.
- [ ] 1.4 `TransactionEmptyState.module.scss`: both links stand in one row that wraps, centred, with a gap. In Ukrainian at 360 px they do not fit on one line.

## 2. e2e (own accounts only)

- [ ] 2.1 After `addExpensesInTwoMonths`, open March 2024 and search for "honey", a note of January. With the keyboard alone, reach "Search in all months" with Tab and press Enter. The row of January is shown, the switch is on, and the search field still has "honey". Turn the switch off: March 2024 is shown, still with the search.
- [ ] 2.2 With the same data, in March 2024 choose the type, the category of the January row, the sort by amount ascending and the search "honey", then click the button. The address has the type, the category, the search, both sort parameters, `period=2024-03` and `allMonths=true`, and no `page`; the row of January is shown. Turn the switch off: March 2024 with the same four.
- [ ] 2.3 360 px wide (`NARROW_PHONE_VIEWPORT`), in both languages, for a search without a match and for a filter without a match: the clear link and the new link are whole inside the viewport (`expectWholeInside`), do not cover each other (`checkIsOverlapping`), and the document does not scroll sideways. "Clear filters" is also a button of the filter bar; the one of the empty result is a link.
- [ ] 2.4 Run `pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts`. The visual baselines show a month with rows, so no file in `apps/e2e/baselines/` changes.

## 3. Docs and archive

- [ ] 3.1 Apply the delta to `docs/specs/transactions/spec.md`, then move this folder to `docs/changes/archive/<YYYY-MM-DD>-search-in-all-months-button/`. The knowledge delta is `none`: no pattern, slot or public file changes.

## 4. Gates

- [ ] 4.1 While working, one package: `pnpm turbo run test --filter=@supertool/features --force` (the same for `surfaces` and `money-tracker`).
- [ ] 4.2 `pnpm gates` is green in the last commit of the branch.
