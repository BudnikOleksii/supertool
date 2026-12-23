# packages/features — `@supertool/features`

The user scenarios: one slice per thing a user does (architecture doc §4). A slice holds the whole scenario, from the button to the call of the port. Source package: no build, no `exports` map, no barrel file. The scenarios move here from `apps/money-tracker` slice by slice (ARCH-07, ARCH-08).

## Commands

```bash
pnpm turbo run test --filter=@supertool/features --force    # vitest + jsdom
pnpm --filter @supertool/features type-check
pnpm --filter @supertool/features lint
```

## Layout

`src/<slice>/<segment>/<file>`, segments `ui`, `api`, `model`, `lib` with the import direction `ui → api → model → lib` (T-47); create only the segments the slice needs. Import exactly `@supertool/features/src/<slice>/<segment>/<file>`. A directory inside a segment is private to the public file with the same name in kebab-case: `ui/export-menu/` belongs to `ui/ExportMenu.tsx`. A directory without such a file is shared by several files of the segment and private to it, like `ui/near-duplicate-alert/`.

- `bulk-delete/`: `ui/BulkDeleteProvider` (the selection of the rows below it, which holds only ids of `visibleIdList`, the action bar, the confirmation), `ui/TransactionSelectCheckbox` (one row; it needs the provider above it), `api/create-bulk-delete-transactions-action`, `model/selection` (the rules of the selection and its cap), `model/bulk-delete-result`. Spec: `docs/specs/transactions/spec.md`. The example of a strict context that two public files share.
- `onboarding/`: `ui/CurrencyStep`, `ui/CategoriesStep` (the default categories, the slot for the import, the end of the onboarding; only one of them runs at a time), `ui/StepIndicator`, `api/create-{update-default-currency,assign-default-categories,complete-onboarding}-action`, `model/onboarding-step` (which step is open), `model/currency-step-schema`. Spec: `docs/specs/onboarding/spec.md`. The example of a slot that reports back to its host.
- `period-select/`: `ui/MonthNavigator` (steps by month and year inside the bounds; it shows the target month at once, so a second step counts from it). Spec: `docs/specs/transactions/spec.md`.
- `transaction-form/`: `ui/TransactionForm` (create and copy with `createAction`, edit with `updateAction`), `api/create-create-transaction-action`, `api/create-update-transaction-action` (save, `revalidatePath`, redirect to the page of the view that holds the row), `api/fetch-transaction`, `model/transaction-form-schema`, `model/build-transaction-request-body`, `model/parse-list-query`. The page reads the view from its URL with `parseTransactionViewParams` and passes it as `view`; `listQuery` of `parseListQuery` is the place "Cancel" returns to. Spec: `docs/specs/transactions/spec.md`.
- `transactions-by-category/`: `ui/ByCategoryAccordion` (the totals of a month by category), `ui/CategoryDetailList` (the transactions of one category; slots `renderSelectionArea`, `renderSelect` and `renderPagination`), their skeletons, `api/fetch-transactions-by-category`. Spec: `docs/specs/transactions/spec.md`. The example of a slice that takes a part of another feature through a slot.
- `transactions-export/`: `ui/ExportMenu` (the menu, the download and its messages), `api/create-export-transactions-action`, `model/export-filter-query`, `model/export-result`. Spec: `docs/specs/import-export/spec.md`. The example of an action that returns data.
- `transactions-list/`: `ui/TransactionListServer` (one page of the month, or why there is none; slots `renderSelectionArea`, `renderSelect` and `renderRowActions`, typed in `ui/transaction-list-slots`), `ui/TransactionFilters` (type, category, search and sort; every change is written to the URL on top of the change that still loads), `ui/TransactionPagination`, `ui/TransactionListSkeleton`, `model/parse-transactions-search-params`, `model/build-list-query` (the URL of a place in the list), `model/build-transactions-suspense-key`. Spec: `docs/specs/transactions/spec.md`. The example of a function slot per row.
- `transactions-import/`: `ui/ImportFlow` (the file, the preview and the start of the import, for any host), `ui/TransactionsImport` (the flow and its report, for the import page), `api/create-{preview,execute}-transaction-import-action`, `model/check-import-file`, `model/import-result`. Spec: `docs/specs/import-export/spec.md`. The example of a flow that another scenario embeds: the host passes `onImported` and `onPendingChange` and shows its own report.
- `transaction-delete/`: `ui/TransactionRowActions` (duplicate, edit and delete of one row, the confirmation), `api/create-delete-transaction-action` (delete, `revalidatePath`, redirect to the same view). Spec: `docs/specs/transactions/spec.md`. The example of an `ActionState` mutation and of a slice that fills a slot.
- `analytics/`: the filter bar and the six cards of the dashboard, one public file each in `ui/` (`Dashboard{Filters,Summary,Trend,Breakdown,TopCategories,DailySpending,RecentTransactions}`, the ones that wait for data with a skeleton next to them), five readers in `api/`, `api/resolve-dashboard-search-params`, and in `model/` the range of the URL, the query, the filter that is still loading, the typed date and the data of the trend chart. Spec: `docs/specs/dashboard/spec.md`. The example of a read-only slice: a card takes the port it reads as a prop (`analyticsApi`), so there is no binding. The page `dashboard/page.tsx` in the app composes the cards and owns the `Suspense` boundaries. Charts: `recharts` is imported only here; the colours are CSS variables (`ui/bar-chart/`), so they follow the theme without JavaScript; the geometry is a number, and every amount a user reads is formatted from the string of the API.

## Add or move a slice

- A new scenario: the `feature-slice` skill (`.claude/skills/feature-slice/`) holds the decisions to record and the templates.
- A scenario that exists in the app: the `slice-migration` skill, with the procedure and the known traps in [docs/ai/knowledge/slice-migration.md](../../docs/ai/knowledge/slice-migration.md).

## Rules

- A feature never imports another feature, in no form (T-43, `slice-boundaries/no-cross-slice-import`). A slice that needs a part of another one exposes a slot, and the page fills it. A slot per row is a function, `renderRowActions({ id, … }) => ReactNode`: it works as long as every component between the page and the row is a server component, because a function cannot cross into a client component. A client component on the way takes ready elements instead. A slot that reports back to its host (`renderImport({ disabled, onPendingChange, onImported })` of `onboarding`) is filled by a small client component of the page.
- **A mutation** is an action factory in `api/`: `create<Name>Action = (ports) => async (input) => result`. The file starts with `import 'server-only'` and takes only the ports it calls. It also exports the type of the action, `ReturnType` of the factory.
- **The binding** is one function in `packages/app-shell/src/server-actions/<slice>.ts`, the only place for `'use server'` (T-40). The page imports it and passes it down as a prop named `<verb>Action`; the component imports only the type.
- **Messages.** One namespace per slice, named after it, in both locales of the app (T-49). `ActionErrorMessage` of `entities/session` shows an error code (T-117).
- **Tests.** `api/` calls the factory with `createFakeServerPorts` and mocks `server-only` (and `next/cache`). `ui/` renders with real message shapes through `NextIntlClientProvider` and passes the action as a prop; it mocks no module of its own slice. Only a `*.test.ts(x)` file may import the test tools (`segment-imports`), so a shared helper in `ui/test-support/` is a wrapper component without them: `render(…, { wrapper: TestMessages })`.
- `Link`, `redirect`, `usePathname` and `useRouter` come from `@supertool/lib/src/i18n-navigation/navigation`; the lint config rejects the ones of `next/navigation`.
- No suppression and no architecture limit above zero in this package.

## Debt by slice

What a slice still reads from a place that is not migrated, or leaves for a later card.

| Slice                      | Debt                                                                                                                                                                                                            | Goes away with                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `transactions-export`      | none                                                                                                                                                                                                            | —                                   |
| `transaction-delete`       | none                                                                                                                                                                                                            | —                                   |
| `bulk-delete`              | none                                                                                                                                                                                                            | —                                   |
| `period-select`            | none                                                                                                                                                                                                            | —                                   |
| `transaction-form`         | The pages `new` and `edit` read `title`, `editTitle`, `emptyCategories*` and `errors.UNKNOWN` from the namespace `transactionForm`                                                                              | the `transactions` surface, ARCH-09 |
| `transaction-form`         | A host that links to the form hands it the place in the list: `TransactionRowActions` does it in the rows, the transactions page with `buildListQuery` for "Add transaction"                                    | — (a rule for every new host)       |
| `transactions-list`        | The title and "Add transaction" of the page are in the namespace `transactionsPage` of the app; the page fills the three slots                                                                                  | the `transactions` surface, ARCH-09 |
| `transactions-by-category` | The titles and the link back are in the namespace `transactionsByCategoryPage` of the app; the page of a category fills the three slots, `renderPagination` with `TransactionPagination` of `transactions-list` | the `transactions` surface, ARCH-09 |
| `transactions-import`      | none                                                                                                                                                                                                            | —                                   |
| `onboarding`               | `CategoriesStepWithImport`, which fills the slot of `CategoriesStep` with `ImportFlow`, and the card with the title of the step are in the route directory of `apps/money-tracker`                              | the `onboarding` surface, ARCH-09   |
| `analytics`                | Its host, the page that composes the cards, is still in `apps/money-tracker`                                                                                                                                    | `surfaces/dashboard`, ARCH-09       |
