# Tasks

Story: #369

Write each test before its code, run it, and keep the failure for the PR body. "Rule" is a recurring transaction. The decisions are in `design.md`.

Files that change:

- `packages/shared/core/src/primitives/date/`: new `add-calendar-days.ts` and `add-calendar-months.ts`; `get-next-calendar-date.ts`
- `packages/shared/config/src/api-limits/`: new `recurring-transaction.ts`
- `apps/api/src/modules/recurring-transactions/`: new module (module, controller, service, repository, `dtos/`, `find-next-recurring-date.ts`, `get-date-in-time-zone.ts`)
- `apps/api/src/database/schemas/`: new `recurring-transactions.ts`, `enums.ts`; a new generated migration `0009_*` with its snapshot and the journal
- `apps/api/src/app/`: `env.schema.ts`, `app.module.ts`; `apps/api/src/shared/constants/openapi-enum-name.ts`
- `apps/api/src/modules/users/users.repository.ts`; `apps/api/src/modules/transaction-categories/` (service and module)
- `turbo.json`, `docker/docker-compose.yml`
- generated: `packages/shared/core/src/api-contract/`, `packages/adapters/backend-api/src/generated/`
- docs: `apps/api/AGENTS.md`, `docs/architecture/target-architecture.md`, `docs/modernization/decisions.md`, `docs/modernization/tasks/DEBT-08-deferred-product-scope.md`, the two living specs, this folder

The `BackendApi` port does not change: its first user comes with story `06-recurring-list-screen`.

## Proof of each behaviour

All paths are under `apps/api/`. `http` is `test/integration/recurring-transactions.integration.spec.ts`, `next` is `src/modules/recurring-transactions/find-next-recurring-date.spec.ts`, `service` is `src/modules/recurring-transactions/recurring-transactions.service.spec.ts`.

| Behaviour | Proof | Steps |
|---|---|---|
| B1 | `http` | 4.1 |
| B2 | `next`; `service`, with a fixed clock | 2.3, 3.4 |
| B3 | `next` | 2.3 |
| B4 | `next`; `http` for the rule without an end | 2.3, 4.1 |
| B5, today | `src/modules/recurring-transactions/get-date-in-time-zone.spec.ts`; `service`, one moment and two time zones | 2.2, 3.4 |
| B5, start-up | `src/app/env.schema.spec.ts`; `test/integration/build-output.integration.spec.ts` | 1.1, 1.2 |
| B6 | `src/modules/recurring-transactions/dtos/create-recurring-transaction.dto.spec.ts`; `http`, which counts the rows | 3.3, 4.2 |
| B7 | `http`, which counts the rows; `service` for the order of the checks | 3.4, 4.3 |
| B8 | `http`; `service` for the order on a fixed day | 3.4, 4.4 |
| B9 | `test/integration/delete-account.integration.spec.ts` | 4.5 |

Acceptance criteria with a proof of their own: A2 is step 2.2; A3 is step 4.1 (row, answer) and the type `string` in `types.gen.ts`; A4 is steps 1.1 and 1.3; A5 is the CI job `client-drift`; A6 is step 5.2; A7 is step 6.2.

## 1. The time zone in the configuration

- [ ] 1.1 `env.schema.spec.ts`: without `APP_TIME_ZONE` the value is `Europe/Kyiv`; `America/New_York` and `UTC` are kept as given; `Mars/Base` and an empty text are refused with an error that names `APP_TIME_ZONE`. Then add the variable to `envSchema`.
- [ ] 1.2 `build-output.integration.spec.ts`: the built process with `APP_TIME_ZONE=Mars/Base` and an otherwise valid environment ends with a non-zero code and names the variable in its error output. The environment of the test must be valid without that value, or it shows nothing.
- [ ] 1.3 Add `APP_TIME_ZONE` to `globalEnv` of `turbo.json` and to the service `api` of `docker/docker-compose.yml` as `${APP_TIME_ZONE:-Europe/Kyiv}`. `docker compose -f docker/docker-compose.yml config` shows the default. `.github/workflows/ci.yml` needs no placeholder, because the variable has a default.

## 2. The dates

- [ ] 2.1 `add-calendar-days.test.ts` and `add-calendar-months.test.ts` in `core`: over the end of a month, a year and a leap February; 0 steps; a month without the day gives its last day (2027-01-31 plus 1 month is 2027-02-28, plus 2 months is 2027-03-31). Then write both and let `getNextCalendarDate` use the first; its test stays as it is.
- [ ] 2.2 `get-date-in-time-zone.spec.ts`: the moment 2026-12-31T22:30:00Z is 2027-01-01 in `Europe/Kyiv` and 2026-12-31 in `America/New_York`; the first and the last minute of a day in Kyiv, in winter and in summer time.
- [ ] 2.3 `find-next-recurring-date.spec.ts`, a table of cases:
  - each interval with a step of 1 and with a step above 1, where today is a date of the rule, the day after one and the day before one;
  - a start date today, in the future, and years ago; a daily rule from 0100-01-01;
  - monthly from 2027-01-31: 2027-02-28, then 2027-03-31, 2027-04-30; 2028-02-29 in a leap year; every 3 months from the 31st;
  - yearly from 2028-02-29: 2029-02-28, and 2032-02-29 again; every 2 years;
  - every 2 weeks keeps its weeks over the end of a year;
  - an end date on the next date (it counts), one day before it (`null`), and in the past (`null`).

## 3. The module

- [ ] 3.1 `recurring-transaction.ts` in `config`: `RECURRING_TRANSACTION_MIN_STEP` (1), `RECURRING_TRANSACTION_MAX_STEP` (99) and the reasons `CATEGORY_TYPE_MISMATCH` and `NO_DATE_LEFT`. The interval is a `pgEnum` in `enums.ts`; its name in the contract, `RecurrenceInterval`, goes into `OPENAPI_ENUM_NAME`.
- [ ] 3.2 The schema file as in `design.md` §5, then `pnpm --filter @supertool/api db:generate`. Commit the generated migration as it is.
- [ ] 3.3 `create-recurring-transaction.dto.spec.ts`: accepts step 1 and 99, a missing `note` and `endDate`, and an end date equal to the start date. Refuses each value of behaviour 6 with a message that names the field: amount `0`, `-1`, `1.234`, `abc` and the number 100; an unknown type, currency and interval; step 0, 100, 1.5, `"2"`, `null` and missing; `2027-02-30` and `2027-1-5` in each date; `endDate: null`; an end date before the start date; U+0000 in `note` and in `categoryId`. Then write the DTO with the constants and validators that exist (`POSITIVE_AMOUNT_PATTERN`, `CURRENCY_CODE_LIST`, `IsCalendarDate`, `IsOrderedDateRange`, `IsNulFree`).
- [ ] 3.4 `recurring-transactions.service.spec.ts` with a fixed clock (`vi.useFakeTimers({ now, toFake: ['Date'] })`):
  - the next date of a rule that started in the past, and the same rule one day after that date;
  - one moment and one rule give different next dates with `Europe/Kyiv` and `America/New_York`;
  - the order of the list, with equal dates and several rules without a date; page 1 and 2 together hold each rule once; a page after the last is empty and keeps the total;
  - the order of the checks: an unknown category and no date left is 404; the wrong type and no date left is `CATEGORY_TYPE_MISMATCH`; a refused rule is not given to the repository.
- [ ] 3.5 Write the repository, the service, the controller with its spec, and the module; add it to `AppModule`. The category comes from `TransactionCategoriesService` (a new read over the existing `findByIdScoped`; the module exports the service), because one module never imports the repository of another. Every endpoint has `AuthGuard` and its error answers in the contract; `:id` uses `NulFreePipe`; the list takes `PaginationQueryDto`.

## 4. Over HTTP, against Postgres

`recurring-transactions.integration.spec.ts`, built like `users-profile.integration.spec.ts`. No clock is faked here: use start dates in 2099, whose next date is the start date, and end dates in 2020.

- [ ] 4.1 B1: a rule with all values, and one without `note` and `endDate`, answer 201 with the category, its parent and the next date; `GET /:id` answers with the same body. `amount` `15000` comes back as the text `15000.00`, and `pg` reads the column as a text too. No row appears in `transactions`.
- [ ] 4.2 B6: one request per kind of value answers 400 with `VALIDATION_ERROR`, and the number of rules stays the same. Also U+0000 in `:id`, and `page=0` and `limit=101` of the list.
- [ ] 4.3 B7: an unknown category and one of another user answer 404 with `NOT_FOUND`; a category of the other type and a rule that ended in 2020 answer 422 with `UNPROCESSABLE_ENTITY` and their `details.reason`. The number of rules stays the same.
- [ ] 4.4 B8: the list of a user with rules on different dates, on the same date and without a date (insert those into the table: the API refuses them), read with `limit=2` page by page, holds each rule once, in order, with the right total, and no rule of another user. `GET /:id` answers 404 for an unknown rule and for one of another user. Without a session all three endpoints answer 401.
- [ ] 4.5 B9, `delete-account.integration.spec.ts`: both users also have a rule; after the delete the acting user has none and the other keeps theirs. It fails before the next line. Then delete the rules first in `deleteAccountScoped`.
- [ ] 4.6 `pnpm generate:client`; commit the result. `amount` is a `string` in the types of the request and the answer.

## 5. Docs and archive

- [ ] 5.1 `apps/api/AGENTS.md`: `APP_TIME_ZONE` in the list of variables with a default; the next date of a rule is calculated on every read, from its start date, in one function; "today" of the API comes from `getDateInTimeZone` with that variable, never from the local date of the process.
- [ ] 5.2 `docs/modernization/decisions.md`: a new row with the next free number (T-157 on 2026-12-28). A transaction date stays a `date` without a time, and "today" follows one time zone from the start-up configuration, `Europe/Kyiv` by default, no zone per user. It answers row 4 of DEBT-08 and refines T-67; source: the owner, decision 7 of PRD 001. Add the reference to T-67 and to the verdict of row 4 in the DEBT-08 card.
- [ ] 5.3 `docs/architecture/target-architecture.md` §15: a row `recurring-transactions` (no slice and no surface yet; the code is in `apps/api`). §15 already says that `operations` gets checks of the configuration at start-up "later": correct that note, and add the check to the row of `operations`.
- [ ] 5.4 Apply the deltas to `docs/specs/recurring-transactions/spec.md` (new; purpose: a user describes a repeating transaction once, and the system knows its dates) and `docs/specs/operations/spec.md`, and move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-stores-recurring-transaction/`.

## 6. Gates and PR body

- [ ] 6.1 `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [ ] 6.2 `pnpm gates` is green on the last commit of the branch.
- [ ] 6.3 Hand over for the PR body, in the report of the phase:
  - the line that the owner has to add to `apps/api/.env.example`, which an agent may not edit: `APP_TIME_ZONE=Europe/Kyiv`;
  - the migration, so the PR needs the label `approved` of the owner;
  - until story 02 is merged, a category that a rule uses cannot be deleted (500, nothing changes);
  - the kind of the change of the generated client (additive only), and a true `Knowledge delta:` line.
