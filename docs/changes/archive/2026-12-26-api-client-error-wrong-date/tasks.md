# Tasks

Story: #314

Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/shared/filters/global-exception.filter.ts` and `global-exception.filter.spec.ts`
- `apps/api/src/shared/validators/is-calendar-date.decorator.ts` and `is-calendar-date.decorator.spec.ts` (new)
- `apps/api/src/shared/validators/validator-messages.spec.ts` (new)
- `apps/api/test/integration/client-errors.integration.spec.ts` (new)
- `apps/api/AGENTS.md`
- at archive time, `docs/specs/{operations,transactions,dashboard}/spec.md` and this folder

## Proof of every behaviour

| Behaviour | Proof |
|---|---|
| B1 | `client-errors.integration.spec.ts` (upload, JSON body, charset) and the table of `global-exception.filter.spec.ts` |
| B2 | `global-exception.filter.spec.ts`, guard |
| B3 | `global-exception.filter.spec.ts`, guard |
| B4 | `client-errors.integration.spec.ts` (one body, two queries) and `is-calendar-date.decorator.spec.ts` |
| B5 | `is-calendar-date.decorator.spec.ts`, guard |
| B6 | `validator-messages.spec.ts` |

## 1. Codes of the exception filter

- [x] 1.1 `client-errors.integration.spec.ts`, built like `transactions-note.integration.spec.ts` (one container, real `AppModule`, a signed-in user). Each of these requests is answered with its status and `ErrorCode.ValidationError`; all three fail on `main` with `INTERNAL_ERROR`:
  - a file of `TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES + 1` bytes to `POST /api/v1/transactions/import`: 413;
  - a valid JSON body above the 2 MB limit of `app.module.ts` to `POST /api/v1/transactions`: 413;
  - a small JSON body with `Content-Type: application/json; charset=unknown` to the same endpoint: 415. `createHttpClient` cannot set this header: call `fetch` in the spec. `HTTP_STATUS_CODE` has no 415: use `HttpStatus.UNSUPPORTED_MEDIA_TYPE` of `@nestjs/common`.
- [x] 1.2 `global-exception.filter.spec.ts`: a table of `HttpException`s without a code, with the statuses 405, 413, 415 and 499, gives `VALIDATION_ERROR` and keeps the status and the message. Fails on `main`.
- [x] 1.3 Same spec, guards: a table of the seven statuses of `STATUS_CODE_MAP` (400, 401, 403, 404, 409, 422, 429) gives the code each has today; an `HttpException` with status 500 and one with 503, both without a code, give `INTERNAL_ERROR`; one with status 503 and an explicit `code` keeps that code.
- [x] 1.4 In `codeForStatus`, a status that is missing from `STATUS_CODE_MAP` gives `ErrorCode.ValidationError` from `HTTP_STATUS_CODE.BadRequest` up to, not including, `HTTP_STATUS_CODE.InternalServerError`, and `ErrorCode.InternalError` otherwise. Add no entry to the map and no error code. Leave the branch for a list of messages in `fromExceptionBody` as it is: it does not use `codeForStatus`, and no code of the API throws a 5xx with such a list.

## 2. Message of `IsCalendarDate`

- [x] 2.1 `is-calendar-date.decorator.spec.ts`, with a fixture DTO as in `is-first-day-of-month.decorator.spec.ts`: `0000-01-01`, `2025-02-30` and a value that is not a string give exactly `['<property> must be a calendar date']`. Fails on `main`: the message is empty. Guards: `2024-02-29` gives no message; a fixture property decorated with `@IsCalendarDate({ message: … })` gives exactly that message.
- [x] 2.2 `client-errors.integration.spec.ts`: each of these answers 400, `VALIDATION_ERROR` and exactly the stated `details.messages`. All fail on `main` with `['']`:
  - `POST /api/v1/transactions` with `date: '0000-01-01'` and otherwise well-formed fields: `['date must be a calendar date']`;
  - `GET /api/v1/transactions?dateFrom=2025-02-30&dateTo=2025-03-10`: `['dateFrom must be a calendar date']`;
  - `GET /api/v1/analytics/summary` with the same range: the same message.
- [x] 2.3 Add `defaultMessage` to the validator, built from `args.property` in the shape of `is-first-day-of-month.decorator.ts`. The validity check does not change.

## 3. No custom validator without a message

- [x] 3.1 `validator-messages.spec.ts` finds the source files of `apps/api/src/shared/validators` with `globSync` (every `*.ts` except `*.spec.ts`), imports each and collects the exported decorators (names that start with `Is`). A table in the spec gives, for each decorator name, a fixture DTO and an input that breaks the rule. The spec asserts that:
  - every file exports at least one decorator, and the names found equal the names in the table, so a new validator without a fixture fails;
  - each fixture gives at least one message, and no message is empty or blank.

  Without step 2.3 it fails for `IsCalendarDate`: show that in a scratch worktree (phase rules), or write this spec before 2.3.

## 4. Documentation

- [x] 4.1 `apps/api/AGENTS.md`, "HTTP contract": a 4xx status without a code of its own carries `VALIDATION_ERROR`, a 5xx `INTERNAL_ERROR`; a custom validator in `src/shared/validators` has a `defaultMessage` and a fixture in `validator-messages.spec.ts`. The `Knowledge delta:` line of the PR body names this file.

## 5. Gates and archive

- [x] 5.1 `pnpm turbo run test --filter=@supertool/api --force` (needs Docker).
- [x] 5.2 The API contract does not change: after the build, `pnpm generate:client` leaves no diff.
- [x] 5.3 Apply the three deltas to the living specs and move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-client-error-wrong-date/`.
- [x] 5.4 `pnpm gates` is green in the last commit of the branch.
