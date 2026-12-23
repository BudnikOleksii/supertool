# Tasks

Read `design.md` first. Scenario names refer to `specs/operations/spec.md`. Every step is test-first. A test marked "regression guard" passes on `main`: see it fail once with the named deliberate break, undo the break, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/app/logger-options.ts` and `logger-options.spec.ts` (new), `apps/api/src/app/app.module.ts`
- `apps/api/test/helpers/api-process.ts` (new), `apps/api/test/integration/database-outage.integration.spec.ts`, `apps/api/test/integration/request-log.integration.spec.ts` (new)
- `apps/api/AGENTS.md`, `docs/ai/knowledge/testing.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`
- at archive time, `docs/specs/operations/spec.md` and this folder

`apps/api/src/auth/**` does not change (risky path). If it turns out that it must, stop and say why.

## 1. The helper

- [x] 1.1 Move the parts that run the built process from `database-outage.integration.spec.ts` to `test/helpers/api-process.ts`: the free port, the start with a given environment, the collected stdout and stderr, the parsed JSON lines, the wait that fails at once when the process exits, and the stop. `NODE_ENV` is an input. `database-outage.integration.spec.ts` uses it, keeps its assertions unchanged and stays green.

## 2. Integration spec, red

- [x] 2.1 New `request-log.integration.spec.ts`: start the container, build, start `main.js` with `NODE_ENV=development` (it migrates and seeds the operator itself), wait for health 200. Cleanup as in `database-outage.integration.spec.ts`; a failed `beforeAll` must not leave the process running. Sign in once, because the auth rate limit is on (5 a minute). Give each request its own query parameter, and wait for the request line with that URL before you read the output: it arrives after the response.
- [x] 2.2 Case "A signed-in request succeeds": sign in, send `GET /api/v1/users/me` with the session cookie, a distinctive second cookie and a distinctive `authorization` value; it answers 200. The whole stdout and stderr hold none of the three values (check the session cookie in its encoded and its decoded form), and the line shows `[Redacted]` for both headers. **Fails on `main`.**
- [x] 2.3 Case "A request fails": the same with 401 (only the distinctive cookie, no session), 404 (unknown path) and 500. For the 500, rename the table `transaction_categories` through an admin pool, call `GET /api/v1/transaction-categories` with the session, and rename it back in a `finally`. Assert that the line with the context `Unhandled exception` exists before the search, so that the case cannot pass without it. **Fails on `main`.**
- [x] 2.4 Case "The other parts of the line are kept": method, URL, status code, a numeric `responseTime`, the client's own header and the `content-type` of the response. Do not assert `[Redacted]` here. Regression guard; deliberate break after 3.2: redact `req.headers` as a whole.
- [x] 2.5 Run the spec against the unchanged production code and keep a request line and an `Unhandled exception` line for the PR body, with the values masked.

## 3. The option

- [x] 3.1 `logger-options.spec.ts`: a `node:http` server with `pinoHttp(buildLoggerOptions(env), stream)`, for each of the three `NODE_ENV` values. Case "A response sets cookies": one `set-cookie` as a string, and two as an array; the handler also writes a line with `req.log`. No line holds a value of a cookie or of `authorization`, and `set-cookie` is `[Redacted]`. Also assert the level: `info` for `production`, `debug` otherwise (regression guard; deliberate break: swap them). Start with a `buildLoggerOptions` that returns only today's level, and see the cookie cases fail because the values are in the line.
- [x] 3.2 Add `redact` to `logger-options.ts` and use `buildLoggerOptions` in `AppModule`. 2.2, 2.3 and 3.1 are green.

## 4. Living docs

- [x] 4.1 `apps/api/AGENTS.md`: the request logger redacts `cookie`, `authorization` and `set-cookie` (`src/app/logger-options.ts`); the paths match only the keys `req` and `res`, so never log headers, a cookie or a token under another key, and add a new secret header to the list. In "Testing", name `request-log.integration.spec.ts` as a second spec that runs the built process.
- [x] 4.2 `docs/ai/knowledge/testing.md`: add `api-process.ts` to the helper table, and name `request-log.integration.spec.ts` in the two places that describe `database-outage.integration.spec.ts` as the exception.
- [x] 4.3 `DEBT-03`, row 13: the status becomes done in #176, with one clause on what was done and one that `set-cookie` was not in the logs of `main`.

## 5. Archive

- [x] 5.1 Append the two requirements of the delta, unchanged, to `docs/specs/operations/spec.md`.
- [x] 5.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-api-logs-no-session-cookie/` and add one `../` to the `../../modernization/` link in `proposal.md`.

## 6. PR body notes

- [x] 6.1 What `main` wrote (2.5, masked), the tests that fail on `main`, and each regression guard with its deliberate break. Say that sign-in itself has no request line on `main`, so the proof for `set-cookie` is the unit spec (`design.md` §1).
- [x] 6.2 Why the value is censored and not removed (`design.md` §2).
- [x] 6.3 Drift class `no-op`, and a true `Knowledge delta:` line with the docs of section 4.

## 7. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 7.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 7.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 7.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 7.4 `pnpm turbo run generate:client --force`, then `git status --porcelain -- packages/shared/core/src/api-contract packages/adapters/backend-api/src/generated` is empty
- [x] 7.5 `pnpm afk:specs check`
