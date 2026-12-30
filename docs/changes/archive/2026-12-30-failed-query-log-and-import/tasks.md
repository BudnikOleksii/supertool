# Tasks

Story: #418

Files that change:

- `apps/api/src/shared/errors/build-loggable-error.ts`, `build-failure-text.ts`, `import-category-missing-error.ts` (new; the last one may live next to `seed-transactions.ts`)
- `apps/api/src/app/logger-options.ts`, `apps/api/src/app/redact-search-of-url.ts` (new), `apps/api/src/app/app.module.ts`
- `apps/api/src/auth/auth.ts` and new files next to it for its logger (`auth-logger.ts`), its error hook and the request context (`auth-request-context.ts`) (risky path: the PR needs `approved`)
- `apps/api/src/shared/guards/auth.guard.ts` and `auth.guard.spec.ts`
- `apps/api/src/main.ts`, `seed.ts`, `count-wrong-links.ts`
- `apps/api/src/modules/recurring-transactions/due-transactions.{scheduler,service}.ts`; `get-loggable-error.ts` and its spec are deleted
- `apps/api/src/database/seeds/seed-transactions.ts`, `apps/api/src/modules/transactions/transactions-import.service.ts`
- `docs/specs/operations/spec.md`, `docs/specs/import-export/spec.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`, `apps/api/AGENTS.md`

No change: `global-exception.filter.ts` (the serializers `err` and `url` of `buildLoggerOptions` clean its line, its own `url` field included; step 4 proves it), the DTOs, `openapi.json`, the client, the frontend and the messages. The 409 is in the contract, and `outdatedPreviewTitle` and `outdatedPreviewDescription` fit in both locales (A3).

Decided while implementing: `src/shared/errors/describe-error.ts` and `redact-failed-query-text.ts` hold the parts that the copy and the change in place share; `src/database/check-is-missing-category.ts` recognises the foreign keys; the Postgres fields of a cause are logged as `err.databaseError`, because pino joins only the messages and the stacks of causes; the auth lines write the path as `req.url`, like every other line.

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1, a request, the session lookup, the whole output of the process | `apps/api/test/integration/failed-query-log.integration.spec.ts` (new) |
| B1, causes, `detail`, `where`, class 22 messages, multi-line values, circular causes | `apps/api/src/shared/errors/build-loggable-error.spec.ts` (new) |
| B1, every line through `pino-http` and through a plain `pino` | `apps/api/src/app/logger-options.spec.ts` |
| B1, B2, an error without a text, and a text that holds `Failed query: … params: …` | `apps/api/src/app/logger-options.spec.ts`, `apps/api/src/auth/auth-logger.spec.ts` (new) |
| C1, a search that succeeds, the whole output | `apps/api/test/integration/request-log.integration.spec.ts` |
| C1, a search whose query fails, the line `Unhandled exception` included | `apps/api/test/integration/failed-query-log.integration.spec.ts` |
| C1, `req.url`, `req.query`, `referer`, a top-level `url`, repeated and encoded names | `apps/api/src/app/logger-options.spec.ts`, `apps/api/src/app/redact-search-of-url.spec.ts` (new) |
| B1, the background job | `apps/api/test/integration/due-transactions.integration.spec.ts` |
| B1, a start and the seed command that fail | `apps/api/test/integration/failed-start-log.integration.spec.ts` (new), `apps/api/src/shared/errors/build-failure-text.spec.ts` (new) |
| B2, sign-in, sign-up, method and path of the request | `apps/api/test/integration/failed-query-log.integration.spec.ts` |
| B1, C2, the session lookup of a protected endpoint: method and path on every line about the error | `apps/api/test/integration/failed-query-log.integration.spec.ts`, `apps/api/src/shared/guards/auth.guard.spec.ts` |
| B1, C2, method and path in the output `# SERVER_ERROR` of a failed sign-in | `apps/api/test/integration/failed-query-log.integration.spec.ts` |
| B2, a call of better-auth without a request | `apps/api/src/auth/auth-logger.spec.ts` |
| B3, code, message of the database, stack, text of the query | `apps/api/test/integration/failed-query-log.integration.spec.ts`, `apps/api/src/shared/errors/build-loggable-error.spec.ts` |
| B4, the five moments of the delete, with and without a token | `apps/api/test/integration/import-deleted-category.integration.spec.ts` (new) |
| B4, the user can act on the 409 | `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` (exists); both locales: CI job `i18n-parity` |
| A2, the answers do not change | the statuses and bodies in `failed-query-log.integration.spec.ts`, green before and after the change |

## Steps

Read `design.md` first. Write each test before its code and keep the failure for the PR body (A1).

- [x] 1. `failed-query-log.integration.spec.ts`, with the built process as in `request-log.integration.spec.ts`. Let real queries fail with the admin pool: a trigger on `transactions` that raises `22P02` with the note in `DETAIL` and, in double quotes, in `MESSAGE` (the rule for the class 22 removes only the quoted part); `sessions` renamed; `users` renamed for the sign-in; a trigger on `users` for the sign-up. Undo each in a `finally`. Send distinctive values and search `getOutput()`, which holds both output streams, for each of them; wait first until the line of the error is there, and for the sign-in also for `# SERVER_ERROR`. Assert the status and the body of each answer: these pass on the old code (A2), the searches fail. The case of the failed search is in step 4. The cases also assert that the request is named:
  - Session: send the transaction list with a distinctive `search`. Collect every line with an `err` that belongs to this request, and assert that the line of the authentication and the line `Unhandled exception` are among them. Each one holds the method and the path, and the line of the authentication holds no query string.
  - Sign-in and sign-up: every line of the authentication about the error holds the method and the path.
  - Sign-in: the text after `# SERVER_ERROR` in `getOutput()` holds the method and the path. `getLogLineList` reads only the JSON lines of the standard output, so it cannot show this. The JSON lines hold the path too, so search only the part that starts at `# SERVER_ERROR`.
- [x] 2. `build-loggable-error.spec.ts` and the function, by the rules of `design.md`. Include a value with a line break and a text like `    at place (file.ts:1:1)`, an error without a stack, a stack without the message, `errors`, and an error that is no failed query. The input is not changed.
- [x] 3. `logger-options.spec.ts`: a failed query as `err` in a line of `pino-http` and of a plain `pino` built with the same options; `logger.error(error)`, `logger.error({ err: error })` and the same with `undefined` as the text; the message of a failed query as a plain text and as an interpolated value. Search the whole line, `msg` included. Then set the serializers `err` and `msg` and the hook `logMethod`. The specs of the pool errors (`log-pool-errors.spec.ts`, `database-outage.integration.spec.ts`) stay green without a change.
- [x] 4. The search text (C1). Write these tests, then the function and the serializers `req` and `url`:
  - `redact-search-of-url.spec.ts`: no query, one and several `search`, `search[]`, `%73earch`, an empty value, `+` and `%20` in the value, a broken encoding, names that only contain the word (`research`), and other parameters that stay byte for byte.
  - `logger-options.spec.ts`: `req.url`, `req.query`, `referer` and a top-level `url`. A plain `node:http` server has no `query`, so give the request one, as Express does, and assert that the handler still reads the original value.
  - `request-log.integration.spec.ts`: a transaction list with `search`, `page` and `type` that ends with 200. `sendLoggedRequest` finds its line by the exact URL, so it needs the expected logged URL here.
  - `failed-query-log.integration.spec.ts`: the same list with `transactions` renamed. Assert that the lines `Unhandled exception` and `request errored` are there.

  In the integration specs use a search text with a space and a Cyrillic word, and search the output for the encoded and the decoded form.
- [x] 5. Background job: change the expectations of `due-transactions.scheduler.spec.ts`, `due-transactions.service.spec.ts` and `due-transactions.integration.spec.ts`. A spy on `Logger.error` now gets the raw error, so the integration spec searches the written line: give the service a logger that is built with `buildLoggerOptions` and writes to a list. Then log `err: error` and delete `get-loggable-error.ts` and its spec.
- [x] 6. better-auth: `auth-logger.spec.ts` first: an error as the only argument (as `list-sessions` does), a text with an error, a text that holds the message of a failed query, a call in the request context (the line has the method and the path) and a call without one (no `req`, no crash). No line holds a value. Then the logger, the request context, `middleware` of `AuthModule.forRoot`, and the hook `onAPIError.onError`, which also puts the method and the path on the error. Then the guard, test first: in `auth.guard.spec.ts` a mock of `getSession` reads the context and finds the method and the path without the query string, and after `canActivate` there is no context. Then run `getSession` of `AuthGuard` in it. The sign-in, sign-up and session cases of step 1 turn green, also the output `# SERVER_ERROR`.
- [x] 7. `build-failure-text.spec.ts` and `failed-start-log.integration.spec.ts`: a migrated database with a trigger that refuses the transactions of the seed; start `main.js` and `seed.js` of the build and wait for the exit. The output holds the message and the code of the database and no value. Then use the function in `main.ts`, `seed.ts` and `count-wrong-links.ts`.
- [x] 8. `import-deleted-category.integration.spec.ts`, one case per scenario of the delta. Block the import with a row of an open database transaction and `waitForBlockedConnections`. It matches the exact number, so delete the category over HTTP only after it has returned for 1 blocked connection, then roll the open transaction back:
  - before the categories are read: hold a new main category that the file names after "Food"; the row of "Food" has a subcategory;
  - before the subcategory is created: hold a subcategory of another main category, with a subcategory of "Food" in the same file;
  - before the rows are resolved: the same hold, with a row directly in "Food";
  - between two batches: hold a transaction with the import key of a row of the first 100, with "Food" only after row 100. Run it with and without a token.

  Move the hold helpers out of `import-preview-token.integration.spec.ts` when both need them. Each case expects 409, `CONFLICT`, and the state of the account after the delete. One more case shows that another refusal of the database stays 500 (`concurrent-imports.integration.spec.ts` has it; keep it green).
- [x] 9. `ImportCategoryMissingError` in `seed-transactions.ts`, and the `ConflictException` in `transactions-import.service.ts` with a case in its spec.
- [x] 10. Docs: apply both deltas to the living specs. Mark item 18 of DEBT-03 as `done in #418`. `apps/api/AGENTS.md`: in "Logging", the serializers and the hook, the two outputs of better-auth, the request context that `middleware` and `AuthGuard` set for them (a new call of `auth.api` inside a request runs in it too), the value of `search` that no logged URL holds (a URL is logged only as `req` or `url`), and the rule to log an error only as `err` and never to write `error.message` of a query elsewhere; in "Failure" of the background job, the line about `getLoggableError`; in "Database", the 409 of a deleted category.
- [x] 11. Move this folder to `docs/changes/archive/<YYYY-MM-DD>-failed-query-log-and-import/`.
- [x] 12. `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [x] 13. `pnpm gates` is green in the last commit of the branch (A5).
