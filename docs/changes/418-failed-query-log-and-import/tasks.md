# Tasks

Story: #418

Files that change:

- `apps/api/src/shared/errors/build-loggable-error.ts`, `build-failure-text.ts`, `import-category-missing-error.ts` (new; the last one may live next to `seed-transactions.ts`)
- `apps/api/src/app/logger-options.ts`, `apps/api/src/app/app.module.ts`
- `apps/api/src/auth/auth.ts` and new files next to it for its logger, its error hook and the request context (risky path: the PR needs `approved`)
- `apps/api/src/main.ts`, `seed.ts`, `count-wrong-links.ts`
- `apps/api/src/modules/recurring-transactions/due-transactions.{scheduler,service}.ts`; `get-loggable-error.ts` and its spec are deleted
- `apps/api/src/database/seeds/seed-transactions.ts`, `apps/api/src/modules/transactions/transactions-import.service.ts`
- `docs/specs/operations/spec.md`, `docs/specs/import-export/spec.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`, `apps/api/AGENTS.md`

No change: `global-exception.filter.ts` (the serializer covers its line), the DTOs, `openapi.json`, the client, the frontend and the messages. The 409 is in the contract, and `outdatedPreviewTitle` and `outdatedPreviewDescription` fit in both locales (A3).

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1, a request, the session lookup, the whole output of the process | `apps/api/test/integration/failed-query-log.integration.spec.ts` (new) |
| B1, causes, `detail`, `where`, class 22 messages, multi-line values, circular causes | `apps/api/src/shared/errors/build-loggable-error.spec.ts` (new) |
| B1, every line through `pino-http` and through a plain `pino` | `apps/api/src/app/logger-options.spec.ts` |
| B1, the background job | `apps/api/test/integration/due-transactions.integration.spec.ts` |
| B1, a start and the seed command that fail | `apps/api/test/integration/failed-start-log.integration.spec.ts` (new), `apps/api/src/shared/errors/build-failure-text.spec.ts` (new) |
| B2, sign-in, sign-up, method and path of the request | `apps/api/test/integration/failed-query-log.integration.spec.ts` |
| B3, code, message of the database, stack, text of the query | `apps/api/test/integration/failed-query-log.integration.spec.ts`, `apps/api/src/shared/errors/build-loggable-error.spec.ts` |
| B4, the five moments of the delete, with and without a token | `apps/api/test/integration/import-deleted-category.integration.spec.ts` (new) |
| B4, the user can act on the 409 | `packages/features/src/transactions-import/ui/ImportFlow.test.tsx` (exists); both locales: CI job `i18n-parity` |
| A2, the answers do not change | the statuses and bodies in `failed-query-log.integration.spec.ts`, green before and after the change |

## Steps

Read `design.md` first. Write each test before its code and keep the failure for the PR body (A1).

- [ ] 1. `failed-query-log.integration.spec.ts`, with the built process as in `request-log.integration.spec.ts`. Let real queries fail with the admin pool: a trigger on `transactions` that raises `22P02` with the note in `MESSAGE` and in `DETAIL`; `sessions` renamed; `users` renamed for the sign-in; a trigger on `users` for the sign-up. Undo each in a `finally`. Send distinctive values and search `getOutput()`, which holds both output streams, for each of them; wait first until the line of the error is there, and for the sign-in also for `# SERVER_ERROR`. Assert the status and the body of each answer: these pass on the old code (A2), the searches fail.
- [ ] 2. `build-loggable-error.spec.ts` and the function, by the rules of `design.md`. Include a value with a line break and a text like `    at place (file.ts:1:1)`, an error without a stack, a stack without the message, `errors`, and an error that is no failed query. The input is not changed.
- [ ] 3. `logger-options.spec.ts`: a failed query as `err` in a line of `pino-http` and of a plain `pino` built with the same options. Then set the serializer. The specs of the pool errors (`log-pool-errors.spec.ts`, `database-outage.integration.spec.ts`) stay green without a change.
- [ ] 4. Background job: change the expectations of `due-transactions.scheduler.spec.ts`, `due-transactions.service.spec.ts` and `due-transactions.integration.spec.ts`. A spy on `Logger.error` now gets the raw error, so the integration spec searches the written line: give the service a logger that is built with `buildLoggerOptions` and writes to a list. Then log `err: error` and delete `get-loggable-error.ts` and its spec.
- [ ] 5. better-auth: the logger, the hook `onAPIError.onError` and the request context through `middleware` of `AuthModule.forRoot`. The sign-in, sign-up and session cases of step 1 turn green, also the line `# SERVER_ERROR`.
- [ ] 6. `build-failure-text.spec.ts` and `failed-start-log.integration.spec.ts`: a migrated database with a trigger that refuses the transactions of the seed; start `main.js` and `seed.js` of the build and wait for the exit. The output holds the message and the code of the database and no value. Then use the function in `main.ts`, `seed.ts` and `count-wrong-links.ts`.
- [ ] 7. `import-deleted-category.integration.spec.ts`, one case per scenario of the delta. Block the import with a row of an open database transaction and `waitForBlockedConnections`, delete the category over HTTP, then roll the open transaction back:
  - before the categories are read: hold a new main category that the file names after "Food"; the row of "Food" has a subcategory;
  - before the subcategory is created: hold a subcategory of another main category, with a subcategory of "Food" in the same file;
  - before the rows are resolved: the same hold, with a row directly in "Food";
  - between two batches: hold a transaction with the import key of a row of the first 100, with "Food" only after row 100. Run it with and without a token.

  Move the hold helpers out of `import-preview-token.integration.spec.ts` when both need them. Each case expects 409, `CONFLICT`, and the state of the account after the delete. One more case shows that another refusal of the database stays 500 (`concurrent-imports.integration.spec.ts` has it; keep it green).
- [ ] 8. `ImportCategoryMissingError` in `seed-transactions.ts`, and the `ConflictException` in `transactions-import.service.ts` with a case in its spec.
- [ ] 9. Docs: apply both deltas to the living specs. Mark item 18 of DEBT-03 as `done in #418`. `apps/api/AGENTS.md`: in "Logging", the serializer, the two outputs of better-auth and the rule never to write `error.message` of a query elsewhere; in "Failure" of the background job, the line about `getLoggableError`; in "Database", the 409 of a deleted category.
- [ ] 10. Move this folder to `docs/changes/archive/<YYYY-MM-DD>-failed-query-log-and-import/`.
- [ ] 11. `pnpm turbo run test --filter=@supertool/api --force`, run as `pnpm gates test --filter=@supertool/api`, which sets the environment.
- [ ] 12. `pnpm gates` is green in the last commit of the branch (A5).
