# Tasks

Story: #374

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `packages/shared/core/src/ports/backend-api.ts`; `packages/adapters/backend-api/src/`: new `create-recurring-transactions-api.ts`, `create-backend-api.ts`; `packages/port-fakes/src/create-fake-backend-api.ts`
- `packages/shared/config/src/i18n/i18n-namespace.ts`
- `packages/features/src/recurring-transactions-list/` (new)
- `packages/surfaces/src/recurring-transactions/` (new)
- `packages/app-shell/src/page-loaders/`: new `load-recurring-transactions-page.ts`; `guarded-page-loaders.test.ts`
- `packages/widgets/src/app-frame/model/active-route.test.ts`
- `apps/money-tracker/`: `src/tool.config.ts`, new `src/app/[locale]/transactions/recurring/page.tsx`, the namespace map, `messages/{en,uk}/recurring-transactions-{list,surface}.json`
- `apps/e2e/src/`: `setup/`, new `specs/recurring-transactions.spec.ts`, `specs/page-structure.spec.ts`; `baselines/`
- docs: see section 6

No change of the API, no new dependency, no new environment variable.

## Proof of each behaviour

`e2e` is `apps/e2e/src/specs/recurring-transactions.spec.ts`. `list` is `ui/RecurringTransactionListServer.test.tsx`, `row` is `ui/recurring-transaction-list-server/RecurringTransactionCard.test.tsx`, `filter` is `ui/RecurringStatusFilter.test.tsx`, `params` is `model/parse-recurring-transactions-search-params.test.ts` and `reader` is `api/fetch-recurring-transactions.test.ts`, all in `packages/features/src/recurring-transactions-list/`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `e2e` (the link and `aria-current`); `active-route.test.ts` | 4.3, 5.2 |
| B2 | `row` (every value); `list` (the limit of 50 and the order of the answer); `e2e` (a real page, and every form of the interval) | 2.4, 2.5, 5.2 |
| B3 | `list` (the redirect to the last page); `e2e` (next page, and page 9 of 2) | 2.5, 5.2 |
| B4 | `params`; `filter`; `list` (the query); `e2e` (the address, a reload, the change of the filter on page 2) | 2.1, 2.5, 2.6, 5.2 |
| B5 | `list`; `e2e` with a new account | 2.5, 5.3 |
| B6 | `reader` (the sign-in and the error); `list` (the message instead of rows or an empty state); `guarded-page-loaders.test.ts` | 2.2, 2.5, 3.2 |

Acceptance criteria with a proof of their own: A1 is step 5.2; A2 is the interval case and the Ukrainian case of 5.2 and the CI job `i18n-parity`; A3 is step 5.4 and `page-titles.test.ts`, which finds the new page by itself; A4 is step 5.5, and the visual QA for both themes; A5 is step 6.1.

## 1. The port

- [x] 1.1 `create-backend-api.test.ts`: the case `recurringTransactions.findAll` with `status`, `page` and `limit` sends `GET /api/v1/recurring-transactions?…`. Then add `RecurringTransactionsApi` with `findAll` and `RecurringTransactionListQuery` to the port, the adapter over `RecurringTransactionsApiService`, and the fake.

## 2. The slice `recurring-transactions-list`

- [x] 2.1 `params`: each status is read; no status, an empty text and `unknown` give no status; of two statuses the first one counts; the page comes from `parsePageParam`. Then write it, with `STATUS_SEARCH_PARAM` (`status`) in the `model` of the slice and the list of statuses from `@supertool/config`. A builder next to it gives the query of a place in the list: without a status the parameter is left out.
- [x] 2.2 `reader`: `cache((api, params, locale) => …)` calls `findAll` and leaves `status` out when there is none; `UNAUTHORIZED` redirects to sign-in in the locale; another `AppError` gives `{ status: 'error' }`.
- [x] 2.3 Register both namespaces and add both message files in both locales. The interval is one ICU plural per unit, with the texts of the table below. The `e2e` of 5.2 checks every unit in both languages with the steps 1, 2, 5, 11, 21, 22 and 99: a test in the app may not import `next-intl` (`next-boundaries/allowed-modules`), and no other package may import the messages of the app.

  | Step | en | uk |
  |---|---|---|
  | 1 | daily, weekly, monthly, yearly | щодня, щотижня, щомісяця, щороку |
  | 2, 22 | every 2 days, weeks, months, years | кожні 2 дні, тижні, місяці, роки |
  | 5, 11, 99 | every 5 days, … | кожні 5 днів, тижнів, місяців, років |
  | 21 | every 21 days, … | кожен 21 день, тиждень, місяць, рік |

- [x] 2.4 `row`: a `li` shows the formatted amount with its currency, the type, `Parent / Child`, the note, the interval, the status, the next date and the end date. Without a next date, an end date or a note, its label is not there either. The status is a text, not only a colour. Dates go through `formatTransactionDate`.
- [x] 2.5 `list` (an async server component, tested like `TransactionListServer.test.tsx`):
  - it asks for the page of the URL with the limit `DEFAULT_PAGE_SIZE` and the status, and shows the rows in the order of the answer and what `renderPagination` returns for `meta`;
  - a page after the last one redirects to the last page and keeps the status;
  - no rules without a status shows the text that says what recurring transactions are for; no rules with a status says that no recurring transaction has it, also for a user without any;
  - a failed read shows the error and neither an empty state nor a row.
- [x] 2.6 `filter` (`'use client'`, `Select` of `@supertool/ui` with a label): it offers all, active, paused and finished, and shows the one of the URL; a choice replaces the address with only that `status`, "all" with no parameter, so the page goes back to the first one. It uses `usePathname` and `useRouter` of `@supertool/lib`.

## 3. The screen and the page

- [x] 3.1 `RecurringTransactionsScreen.test.tsx`: one `h1`; the filter with the status of the URL; the rows; the pagination with "Page 1 of 2"; the skeleton replaces the rows while another page or status loads. Then write the screen: the `h1` "Recurring transactions" / "Регулярні транзакції", the filter, and the list in a `Suspense` boundary whose key holds the status and the page.
- [x] 3.2 `load-recurring-transactions-page.test.ts`: the loader gives the port and the parsed params, and reads nothing but the profile. Then write it. Add it to the two cases of `guarded-page-loaders.test.ts` for a visitor and a new user; not to the third one, "when the session ends before a read", because this loader has no read of its own (2.2 covers it).
- [x] 3.3 `transactions/recurring/page.tsx`: `generateMetadata`, `setRequestLocale`, the loader, the screen.

## 4. The sidebar

- [x] 4.1 Remove `disabled` from the entry in `tool.config.ts`.
- [x] 4.2 Keep the support of a disabled item in `packages/widgets`: `docs/specs/navigation/spec.md` describes it for any page, and its tests stay.
- [x] 4.3 `active-route.test.ts`: `/transactions/recurring` is an ordinary item and finds itself; the disabled example gets an invented address.

## 5. The browser

- [x] 5.1 `apps/e2e/src/setup/`: after the seed, insert the rules of the operator (`design.md` §3), with the same check of the database name as the reset. 51 active ones with different start dates from 2099-01-01 on, so page 1 is full; the 28 after the first one have each unit with each step of 2.3; the first is every 2 weeks, with a category that has a parent, an end date, and a note that is one unbroken word of more than 60 characters. One paused, one finished.
- [x] 5.2 `e2e` as the operator, which changes nothing:
  - from the dashboard: open "Transactions" in the sidebar, follow "Recurring"; the address is `/transactions/recurring`, and only this link has `aria-current="page"`;
  - the first page has 50 rows, and the first row shows its values with "every 2 weeks" and its next date; under `/uk` it shows "кожні 2 тижні";
  - every interval of the table in 2.3, in English and in Ukrainian;
  - the next page has the last active rule first, and then the paused and the finished one, in any order, which show no next date; `?page=9` leads to page 2;
  - on page 2 the filter "Paused" gives an address with `status=paused` and without `page`, and one row; a reload shows the same; `?status=unknown` shows the list with all rules.
- [x] 5.3 `e2e` with `accountTest`: a new account sees the text for no rules, and after the filter "Paused" the text that no recurring transaction has this status.
- [x] 5.4 `page-structure.spec.ts`: add `/transactions/recurring`.
- [x] 5.5 `e2e` with `PHONE_VIEWPORT`, in English and Ukrainian: the page has no sideways overflow (`checkHasSideOverflow` on `html`), and every value of the first row, the long note included, is inside the row (`checkIsInside`).
- [x] 5.6 Run `recurring-transactions.spec.ts`, `page-structure.spec.ts` and `visual.spec.ts` with `--build`. The open group shows the entry, so the desktop baselines of `transactions` and `transactions-by-category` can change by the colour of "Recurring" and by nothing else. A difference below the threshold needs no new baseline.
- [x] 5.7 Visual QA of the page (`docs/ai/knowledge/visual-qa.md`): both themes, phone and desktop, for the list, the open filter, both empty texts and the error.

## 6. Documents and gates

- [x] 6.1 `docs/architecture/target-architecture.md`: §4 the feature `recurring-transactions-list`, the surface `recurring-transactions` with `RecurringTransactionsScreen`, the new user in the rows of the entities `transaction` and `category`, and the slot `renderPagination`; §5 the member `recurringTransactions`; §15 the row `recurring-transactions`.
- [x] 6.2 `packages/features/AGENTS.md`, `packages/surfaces/AGENTS.md` ("Layout"); `docs/ai/knowledge/ports.md` (the members of `BackendApi`); `apps/e2e/AGENTS.md` ("Data rules": the rules of the operator, and that the setup inserts them).
- [x] 6.3 `pnpm turbo run test --filter=@supertool/features --filter=@supertool/surfaces --filter=@supertool/app-shell --filter=@supertool/widgets --filter=@supertool/adapter-backend-api --filter=@supertool/money-tracker --force`.
- [x] 6.4 Apply the delta to `docs/specs/recurring-transactions/spec.md`, and replace "No screen shows the rules yet." in its Purpose: the page "Recurring" shows the rules. Move this folder to the archive.
- [x] 6.5 `pnpm gates` is green on the last commit.
