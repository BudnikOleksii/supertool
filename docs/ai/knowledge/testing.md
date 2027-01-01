# Testing recipes

Long-form companion of the root `AGENTS.md` (hard rule 5: tests ship in the same change as the feature). Loaded on demand; nothing here is read at session start.

## What runs where

| Kind | Where | Tool | Command |
|---|---|---|---|
| API unit specs | `apps/api/src/**/*.spec.ts`, next to the code | Vitest + SWC, `node` environment | `pnpm --filter @supertool/api test` |
| API integration specs | `apps/api/test/integration/<feature>.integration.spec.ts` | Vitest + Testcontainers (Postgres 16) | same command; needs Docker |
| Frontend unit and component tests | `src/**/*.test.ts(x)` in `apps/{money-tracker,health-and-food}` and `packages/{entities,features,surfaces,widgets,app-shell,port-fakes}`, `packages/shared/{ui,lib,config,core}`, `packages/adapters/{auth,backend-api,env,error-reporter}` | Vitest + jsdom + Testing Library; `node` environment in the packages without React components, except `adapters/auth`, whose client runs in the browser | `pnpm --filter @supertool/<name> test` |
| Story tests and the a11y gate | every story in `apps/storybook/src/stories/`, in both themes | Vitest browser mode (headless Chromium) via `@storybook/addon-vitest`; axe violations fail | `pnpm turbo run test --filter=@supertool/storybook --force`; see `apps/storybook/AGENTS.md` |
| Browser tests with the real mouse | `apps/storybook/src/browser-tests/**/*.test.tsx`, only for what jsdom and a `play` function cannot show, for example a colour under `:hover` | plain Vitest browser mode (headless Chromium) without Storybook, the project `browser-tests` | the same command; alone: `pnpm --filter @supertool/storybook exec vitest run --project 'browser-tests*'` |
| Ops script tests | `scripts/ops/*.test.mjs`, `scripts/check-ai-setup.test.mjs`, `scripts/check-i18n-parity.test.mjs` | Vitest | `pnpm --filter @supertool/ops-scripts test` |
| Browser flows and visual baselines | `apps/e2e/src/specs/` | Playwright in a pinned container | the job `e2e` of the pull request; by hand one spec, see `apps/e2e/AGENTS.md` |

`pnpm test` at the root runs every `test` task through turbo.

## Running

- One package: `pnpm --filter @supertool/api test`.
- One file or a name filter: pass it after the script, for example `pnpm --filter @supertool/api test src/modules/users/users.service.spec.ts`.
- Watch mode: `pnpm --filter @supertool/<name> test:watch`.
- Run tools through the pnpm scripts, not through `node_modules/.bin`.
- Turbo caches `test`. When the run is your proof, add `--force` (`pnpm test --force`); a replayed log proves nothing about the current tree.
- One package as proof: `pnpm turbo run test --filter=@supertool/<name> --force`. Never `pnpm --filter @supertool/<name> test --force`: that form skips turbo, so `--force` reaches vitest, which rejects it. Acceptance criteria, `tasks.md` gates and story files name the turbo form.
- A pnpm crash with `H.replace is not a function` is transient: run the same command again.
- Do not run the whole e2e suite as an extra verification step: the pull request runs it when the change can reach the app, and a push does not (T-138). Run one spec by hand when you wrote or changed it, when a change is visible on a screen of the visual baselines, or to reproduce a failure of CI (`apps/e2e/AGENTS.md`). An afk phase may also run a single spec on old code in a scratch worktree (`.claude/skills/afk-team-lead/phase-rules.md`, "Old or broken code").

## API unit spec

- `apps/api/vitest.config.mts` compiles with SWC (`legacyDecorator` + `decoratorMetadata`), because Nest DI needs decorator metadata. This is why injectables need an explicit `@Inject(...)` and must not be `import type` (see `apps/api/AGENTS.md`).
- `apps/api/vitest.setup.ts` fills the required environment variables with test values when they are not set.
- Write one co-located spec per controller and per service. Mock the layer below (a service spec mocks the repository), not the database driver.
- A unit spec that starts `AppModule` has no database container: it overrides `DueTransactionsService` (`health.client.spec.ts`), or the background job writes to the local database of the developer.

## API integration spec

Each spec file, except `build-output.integration.spec.ts`, `database-outage.integration.spec.ts`, `request-log.integration.spec.ts`, `failed-query-log.integration.spec.ts`, `failed-start-log.integration.spec.ts` and `pool-teardown.integration.spec.ts` (all below), starts its own Postgres container, applies the real migrations and boots the real `AppModule`. The helpers are in `apps/api/test/helpers/`:

| Helper | Gives you |
|---|---|
| `postgres-container.ts` | `startPostgresContainer`, `buildDatabaseUrl`, `runMigrations`, `BOOT_TIMEOUT_MS` |
| `integration-app.ts` | `configureTestEnvironment`, `bootIntegrationApp`, `stopIntegrationApp` |
| `end-pool.ts` | `endPool(pool)`: ends a `pg` pool and waits until its connections are closed; rejects when one is still open `POOL_CLOSE_TIMEOUT_MS` after `pool.end()` has resolved. A client that was never released keeps `pool.end()` itself waiting, and then the timeout of the hook ends the test |
| `build-api.ts` | `buildApi()`: builds the API into a temporary directory and returns `outputDirectory` and `remove` |
| `api-process.ts` | `startApiProcess(options)`: runs the built `main.js` (or `seed.js` as `entryFile`) as a child process with the given `NODE_ENV` and returns its output, its parsed log lines, `waitUntil`, `waitUntilHealthy`, `waitForExitCode`, `signInAsOperator` and `stop` |
| `built-api.ts` | `createBuiltApi(operator)`: a container, a build and its running process with `start` and `stop`, `signIn`, `queryAsAdmin` and `runWithoutTable`, which renames a table while a request runs; `buildSessionSecretMap(cookie)`: the forms of a session token to search the output for |
| `http-client.ts` | `createHttpClient(() => baseUrl)` with JSON request helpers |
| `raw-http-client.ts` | `createRawHttpClient(() => baseUrl)` with `rawGet`: the raw, still compressed body and the headers; rejects after a deadline |
| `auth-client.ts` | `buildTestUser(suffix)`, `createAuthClient(httpClient)` with `registerAndSignIn` returning the session cookie |
| `import-client.ts` | `createImportClient({ getBaseUrl, getPool })`: import, preview, seed, edit and rename for one account, `exportFile`, `previewFile` and `importFile`, which download the CSV or JSON export and send a file with a given name and text, `requestImport`, which sends preview tokens and returns the raw answer, and `expectIngestAddsOnly`, which compares the preview, the counts and the stored rows of an import |
| `import-rows.ts` | `VALID_IMPORT_ROW`, and `WRONG_FIELD_ROW_LIST` and `WRONG_ROW_LIST`: wrong rows of a file, each with the `reason` and the error text that the row check gives; `buildRowError({ rowNumber, reason, error })`: the error object of the API for one of them, with `DATE_ROW_ERROR`, `TYPE_ROW_ERROR` and `AMOUNT_ROW_ERROR` for the usual kinds |
| `seed-data-dir.ts` | `createSeedDataDir(content)`: writes a seed file into a temporary directory and returns `dataDir` (for `runSeed` and `loadSeedData`) and `remove` |
| `fixed-date-api.ts` | the API on a fixed date: `startDatabase` and `stopDatabase` for `beforeAll` and `afterAll`, `startApi(moment)`, `startApiWithoutTimer(moment)`, `runCheck(moment)` for one check of the background job, `setNow(moment)`, which moves the date, and the `httpClient` and `authClient` of the running API |
| `recurring-rules.ts` | on top of `fixed-date-api.ts`: accounts, rules and their transactions, `changeRule`, `refuseAmount` (Postgres refuses a transaction), `holdRule` (locks the row of a rule), and `signInOn`, which moves the date and signs in |
| `run-migrations-before.ts` | `runMigrationsBefore({ databaseUrl, tag })`: applies only the migrations before the one with the tag, for a spec that checks what a migration does to stored rows |
| `wait-for-blocked-connections.ts` | `waitForBlockedConnections(pool, count)`: waits until exactly that many connections of the database wait for a lock and returns their pids; `waitUntilFound` polls any other state until a deadline. Use them instead of a fixed sleep in a test of a race: a connection of the test holds the lock, and releases it when the others are blocked |
| `hold-rows.ts` | `holdCategory`, `holdImportedTransaction` and `holdRecurringTransaction`: insert a row in an open database transaction, so an import that inserts the same row, or a delete of its category, waits until `commit` or `rollback`; `holdStoredCategory` locks a category that exists, so its updates wait in the order in which they were sent |
| `decimal-safe-sums.ts` | sums of money per currency computed with `decimal.js`, for assertions that must not use floats |

Skeleton (the full example is `apps/api/test/integration/users-profile.integration.spec.ts`):

```ts
let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { registerAndSignIn } = createAuthClient(httpClient);

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container });
});
```

- Each test registers its own user with `buildTestUser('<unique-suffix>')`, so tests in one file do not share data.
- Go through HTTP with the session cookie. Assert on the status code constants and error codes from `@supertool/core/src/app-error/`.
- Money assertions compare strings or use the `decimal.js` helpers (hard rule 1).
- The container is stopped in `afterAll`; pass any extra `pg` pools you opened as `poolList` so they are closed first. The helper waits until their connections are closed: `pool.end()` alone resolves earlier, and Postgres then ends the open connections with an unhandled `57P01`. End a pool that a spec closes itself with `endPool`, never with `pool.end()`. `stopIntegrationApp` always stops the container, even when closing the app or a pool fails, and then rethrows the first error.
- A spec that needs a fixed day boots the API with a fixed `Date`, through `test/helpers/fixed-date-api.ts` (`due-transactions.integration.spec.ts`, `change-recurring-transactions.integration.spec.ts`, `pause-recurring-transactions.integration.spec.ts`): after the container has started, `vi.useFakeTimers({ now, toFake: ['Date'] })`, so the other timers stay real and Postgres and HTTP work; `vi.useRealTimers()` before the container stops. A new start of the API on another day is: close the app, `vi.resetModules()` (the pool of better-auth is a singleton of its module), `vi.setSystemTime(…)`, `bootIntegrationApp()`. After `resetModules` import a class for `app.get(…)` dynamically, because a static import is another DI token, and sign in again after a jump of some days. The deadline of `waitUntilFound` never passes with a fixed `Date`: the timeout of the test ends it.
- The background job of the API checks at the start and every 60 real seconds. It reads the rules with a plain `SELECT`, which waits for no row lock and logs nothing when it succeeds; only a due rule makes it lock a row, insert transactions and possibly log. So a spec stops it when both are true: it stores a rule that is due, or becomes due, while the test runs; and it counts blocked connections or log lines, or decides itself when a check runs. Such a spec calls `beforeApplicationShutdown()` of `DueTransactionsScheduler` (`startApiWithoutTimer`) and runs each check through `DueTransactionsService` with a moment of its own (`runCheck`). `delete-category-race.integration.spec.ts` counts blocked connections and does not stop the job, because its only rules start in 2099.
- `build-output.integration.spec.ts` needs no Docker: it builds the API into a temporary directory under `apps/api/node_modules/.tmp/` and checks that the build holds every migration and every seed data file, and that the built process refuses `AUTH_RATE_LIMIT_DISABLED=true` in production and an unknown `APP_TIME_ZONE`.
- `database-outage.integration.spec.ts`, `request-log.integration.spec.ts` and `failed-query-log.integration.spec.ts` start their own Postgres container but run the built `main.js` as a child process (`api-process.ts`) instead of `AppModule`, and let it apply the migrations and seed the operator. Use this form when the claim is about the process or its output (it stays up, a log line holds no secret). `failed-start-log.integration.spec.ts` runs `main.js` and `seed.js` the same way on a migrated database that refuses the rows of the seed.
- `pool-teardown.integration.spec.ts` starts a Postgres container without migrations or `AppModule`: it checks that `stopIntegrationApp` closes the pools before it stops the container, and that a query still rejects when Postgres ends its connection.

## Frontend tests

- `apps/money-tracker/vitest.config.mts` sets `oxc: { jsx: 'react-jsx' }`: the app's tsconfig keeps JSX as `preserve` for Next.js, and Vitest needs it transformed.
- Tests are co-located and named after the unit: `Button.test.tsx` next to `Button.tsx`, `format-amount.test.ts` next to `format-amount.ts`.
- Server reads (`api/` segment of `packages/features` and `packages/entities`), action factories (`api/` segment of a slice) and their bindings (`packages/app-shell/src/server-actions/`) are tested as plain functions next to the file.
- An async server component nested inside another one renders only with `await act(async () => render(…))`, and React warns about it. The tests of a screen do it ([packages/surfaces/AGENTS.md](../../../packages/surfaces/AGENTS.md)). Inside a slice keep the inner component synchronous and pass it what it needs as props (`TransactionCard` inside the async `TransactionList`).
- A test of the real texts of an app (plural forms) is in `apps/money-tracker/src/i18n/` and formats them with `intl-messageformat`, the formatter inside `next-intl` (`bulk-delete-messages.test.ts`): `next-boundaries/allowed-modules` allows `next-intl` itself only in route files there.
- There is no `@testing-library/jest-dom`: use core Vitest matchers on DOM values (`getAttribute`, `hasAttribute`, `classList`, `toBeNull`).
- Open-state tests of popups in jsdom: stub `HTMLElement.prototype.scrollIntoView`, `hasPointerCapture` and `releasePointerCapture` in `beforeAll`, then open with `fireEvent.click` or an `Enter` keydown; the content renders into the portal.

## Every guard has a test that fails without it

A guard is a condition or a line that only matters when something goes wrong: a refused input, a limit, a redaction, a rollback, a lock, an early return, a cache that is cleared, an input of a CI action. The happy path stays green without it, so the usual tests do not see its loss.

- List the guards of the diff, and name for each the test that turns red when the guard is gone. A condition with two halves (`a || b`) has two guards.
- Not sure: take the guard out in a copy and run the test (in an afk tick the scratch worktree of `phase-rules.md`, "Old or broken code"). A green run means that the test is missing, or that it checks a helper and not the place that calls it.
- Two calls of one helper are two guards: the title and the body of an issue are redacted by separate calls.

## Before you call it done

`pnpm lint`, `pnpm fmt:check`, `pnpm type-check`, `pnpm stylelint`, `pnpm test`, `pnpm build`, `pnpm ai:check`, `pnpm afk:evals check`, and `pnpm i18n:parity` when messages or a switcher constant (`THEME_OPTION_LIST`, `LOCALE_CODE_LIST`) changed. `pnpm gates` (`scripts/ops/run-gates.mjs`) runs all of them, `lint:arch` and `afk:specs check` in two parallel streams, with `--force` and with the placeholder environment of `ci.yml`, so it works in a worktree without `.env`; `pnpm gates test --filter=@supertool/<name>` runs one gate for one package. CI runs the same gates plus `client-drift` and the e2e suite (`.github/workflows/ci.yml`). There the API tests have a job of their own, `test-api`, which runs when the API or a workspace package it depends on changes, and the stories do not run for a change of the API only (T-139). The job `test` runs every other package, a new one included, for any code change. An API spec reads no file outside `apps/api`: `scripts/ops/job-inputs.test.mjs` fails when one does.
