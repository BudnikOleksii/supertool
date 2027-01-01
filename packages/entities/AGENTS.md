# packages/entities — `@supertool/entities`

The domain concepts that two or more slices use: types, pure rules, shared **reads** and UI atoms (architecture doc §4). No mutation, no orchestration, no store. With one consumer the code stays in that feature. Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/entities --force    # vitest + jsdom
pnpm --filter @supertool/entities type-check
pnpm --filter @supertool/entities lint
```

## Layout

`src/<slice>/<segment>/<file>`, segments `ui`, `api`, `model`, `lib` with the import direction `ui → api → model → lib` (T-47). Import exactly `@supertool/entities/src/<slice>/<segment>/<file>`.

- `session/`: `model/profile` (`Profile`), `api/fetch-profile` (`null` when the profile cannot be read, because the landing and the auth pages render without the API), `api/fetch-profile-locale`, `ui/ActionErrorMessage` (the text of a failed mutation, T-113 and T-117: the message of the code from the caller's namespace, or an expired session with a link to sign-in) and `ui/SessionExpiredMessage` (namespace `session`). It knows nothing about Money Tracker (T-42).
- `category/`: `model/category-hierarchy` (the two-level tree), `model/get-category-label` (`Parent / Child`), `api/fetch-category-list` (takes the `locale`), `ui/CategoryPicker` (the two-pane picker of the transaction form and filters; keyboard behaviour in `docs/specs/categories/spec.md`; `isFormField` makes the trigger a `combobox` that is named after the field and its value and can be invalid through `errorId`, which a `button` cannot. The filters do not use it: no value is wrong there, so they stay a `button` named `ariaLabel`. In both a long name of the chosen category wraps and the field grows; it is never cut). The picker reads the namespace `category`; the app that renders it ships the message file.
- `diary-day/`: `model/compare-with-limit` (what is left of the limit of a day or how much is over it; a total equal to the limit is within it), `model/build-day-href` (the link to a day of the food diary), `model/search-params` (`date`).
- `dish/`: `model/dish-form-schema` (the calories stay a text; a message is a key of the namespace of the form), `model/build-dish-request-body`, `api/fetch-dish-choice` (all dishes, the ones recorded most first), `api/store-dish`.
- `period/`: `model/period` (the month as `YYYY-MM`, its date range and its bounds, T-115: `checkIsSelectablePeriod` judges a value from the URL, `checkIsValidPeriod` only its form; `checkIsSelectableDate`, `MIN_SELECTABLE_DATE` and `getMaxSelectableDate` are the same bounds for a day), `model/format-period-label` (only the month name starts with a capital letter, in every locale), `model/list-period` (`ListPeriod`, the month of a list and whether it shows all months: `getListDateRange`, without dates for all months, `buildPeriodQuery`, which writes no month when `ListPeriodFromAddress` knows none, and `checkIsAllMonths`), `model/search-params` (`period`, `allMonths`, `dateFrom`, `dateTo`), `api/resolve-default-period` (the month to open: the URL, else the latest transaction, else the current month) on top of `api/fetch-latest-transaction-date`.
- `quantity/`: `model/check-quantity` (whether a typed text is an amount in portions or in grams inside the bounds of `@supertool/config`).
- `recipe/`: `ui/RecipeCaloriesSummary` (the calories of a recipe, or what is missing for them), `ui/CaloriesPerMeasure`, `model/find-names-without-calories`. They read the namespace `recipeCalories`.
- `recurring-transaction/`: `api/fetch-recurring-transactions` (one page of the rules, with a status or without), `api/find-recurring-transaction-page` (the page that holds a rule, or `null` when none does or a read fails), `api/find-nearest-recurring-transaction-page` (the current page while it has rows or when the read fails, else the last one), `model/search-params` (`status`). Its slices take the page param from `transaction/`, because an entity does not import another one.
- `transaction/`: `model/transaction-type`, `model/search-params`, `model/build-transactions-redirect-query` and `model/parse-transaction-view-params` (the URL contract of the lists: write and read the type, category, search and sort; the caller adds the period, because an entity does not import another one), `model/parse-page-param` (the page from the URL, inside its bounds), `model/list-place` (the search and the page of a list with nothing else in its address: read and write), `lib/format-transaction-date`, `api/fetch-transactions` (of a range of dates, or of every month without dates), `api/find-nearest-transaction-page` (the current page of the filtered list while it has rows, else the last one; the first one when the rows cannot be counted).

## Rules

- An entity never imports another entity, in no form (T-43, `slice-boundaries/no-cross-slice-import`). The code that uses both combines them.
- **A reader** is `cache((api, …params) => …)` in `api/`, starts with `import 'server-only'` and takes the member of `BackendApi` that it calls, not the whole container (T-40). A server component passes `(await getServerPorts()).backendApi.<member>`, which is the same object during one request, so `cache` works.
- A reader that has to redirect takes the `locale` and catches with `toReadFailure(error, locale)` of `@supertool/lib/src/i18n-navigation/to-read-failure` (T-114): `next-intl/server` is not allowed in this layer.
- A reader that a client component calls has its `'use server'` entry in `packages/app-shell/src/server-actions/`.
- Money stays a string, as in the API contract.
- Tests answer the port with `createFakeBackendApi` from `@supertool/port-fakes` and mock `server-only`.
