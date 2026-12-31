# Tasks

Story: #463

## Proof of each behaviour

`dishes` is `apps/api/test/integration/dishes.integration.spec.ts`, against a real Postgres.

| Behaviour | Proof |
|---|---|
| B1 | `dishes`: "stores a dish with the measure ...", "accepts the bounds ..." |
| B2 | `dishes`: the three tests of the list and the search |
| B3 | `dishes`: "stores a dish ..." reads it by its id |
| B4 | `dishes`: "changes ... and keeps the other values", "refuses a change with a wrong value ..." |
| B5 | `dishes`: "deletes only the named dish" |
| B6 | `dishes`: "answers 404 for an unknown dish and for one of another person" |
| B7 | `dishes`: "refuses a wrong or missing value ...", "refuses a change with a wrong value ..." |
| B8 | `dishes`: "gives dishes with the same name a fixed order over the pages", "deletes only the named dish" |
| B9 | `dishes`: "answers 401 without a session" |
| B10 | `apps/api/test/integration/delete-account.integration.spec.ts` |

## Decisions

- The list is sorted with the collation `uk-x-icu`. The default order of the database depends on its image, and the one of the tests puts `Є`, `І`, `Ї` and `Ґ` after `Я`.
- The values of the database enum are written out in `enums.ts`, because `drizzle-kit` cannot load `@supertool/config`. The type check fails when they differ from `DISH_MEASURE`.
- The port `BackendApi` gets its methods with the first screen that calls them (#464).

## Implementation

- [x] 1. Limits and measures in `@supertool/config`, the table and its migration.
- [x] 2. The module `dishes` and its tests.
- [x] 3. The search condition is shared with the transactions.
- [x] 4. The generated client and the living docs.
