# Design

## The address

`allMonths=true` beside `period`. Any other value, or none, means off. `period` stays in the address and is only not used for the request. The name `ALL_MONTHS_SEARCH_PARAM` lives in `packages/entities/src/period/model/search-params.ts`. `TransactionsSearchParams` gets `isAllMonths: boolean`; `period` stays required.

Two pure helpers keep the rule in one place, in `packages/entities/src/period/model/`:

- `getListDateRange({ period, isAllMonths })`: `{}` for all months, else `getMonthDateRange`.
- `buildPeriodQuery({ period, isAllMonths })`: `period`, and `allMonths` only when it is on.

An optional date that is absent must be absent in the request too, not `undefined`.

## One pending address for all controls (behaviour 7)

Today `MonthNavigator` and `useFilterQuery` each have a `useOptimistic` of their own. Each one builds its next address from what it knows, so a third control would lose a change of the other two that still loads.

The pending address gets one owner: `LatestQueryProvider` and `useLatestQuery()` in `packages/shared/lib/src/i18n-navigation/`, the directory of `lib` that may import Next.js (T-45), with `createStrictContext`. The provider holds `useOptimistic(useSearchParams().toString())` and gives `latestQuery` and `replaceQuery(nextQuery)`. `replaceQuery` sets the optimistic value and calls `router.replace` in one transition, as both hooks do now.

- `TransactionFilters` uses it instead of the state in `useFilterQuery`. What a change does to the query stays in `buildFilterQuery`.
- `MonthNavigator` and the switch use it too. The shown month is the `period` of the latest query when it is valid and inside the bounds, else the `period` prop. For a loaded address both are the same, because the page loader uses a selectable `period` as it is; the prop covers an address without a month or with a wrong one. So no second optimistic state is needed, and turning the switch on writes the shown month.
- The three screens with a `MonthNavigator` mount the provider around their content. The by-category screens do not change in behaviour.
- `TransactionPagination` uses it too, or a step to another page right after a use of the switch would turn all months off. The list of recurring transactions shows the same pagination, so `RecurringTransactionsScreen` mounts the provider as well.

Rejected: a provider inside one of the slices (a slice may not import another one); an optional context with a fallback (a missing provider would bring the defect back without an error).

## The control

`packages/features/src/period-select/ui/ListPeriodControl.tsx` renders `MonthNavigator` only while the latest query has the switch off, and the switch always. The switch stays at the same place in the tree, so it keeps the focus. The mode comes from the latest query, so the switch answers at once. It is a `Button` with `aria-pressed` and a visible text that does not change with the state.

## The form

Until the story `03-return-to-all-months`, the links to the form hold the month, the filters and no mode. They also hold no `page` while all months are shown: page 7 of all months is no place in one month.
