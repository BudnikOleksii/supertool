# apps/e2e — Playwright end-to-end suite

The regression net for the tool apps: one spec per user flow plus visual baselines. Every upgrade and migration card must leave it green.

## Run it

**The suite runs in the pull request.** The job `e2e` runs it when the change can reach the running app: `apps/**`, `packages/**`, `docker/**`, the lockfile or the root build config. It is skipped for code that never reaches the app (unit tests, `apps/storybook`, `packages/port-fakes`, `packages/lint-config`; T-121, T-136), for the tooling and for docs. The path list is `scripts/ops/changed-areas.mjs`; a push to `main` always runs the suite. A red shard blocks the merge. `pnpm push` and the pre-push hook run no e2e (T-138).

The job splits the suite into shards on arm64 runners (T-137). Every shard starts its own stack, signs the operator in itself and uploads its own report, `playwright-report-<shard>`. To repeat one by hand: `pnpm test:e2e -- --shard=1/2`.

Do not run the whole suite by hand as an extra verification step: a PR that needs e2e evidence links its CI run. Run these by hand before you push, with `--build` after an edit of the app (without it the runner tests the old build):

- a spec that you wrote or changed;
- `src/specs/visual.spec.ts` when the change is visible on a screen of the visual baselines;
- the spec that failed in CI, to see the failure before you fix it.

```bash
pnpm test:e2e                                  # from the repo root: builds api + web, then runs the suite
pnpm --filter @supertool/e2e test:e2e --build src/specs/transactions.spec.ts   # build, then one spec
pnpm --filter @supertool/e2e test:e2e src/specs/transactions.spec.ts   # one spec on the existing builds
pnpm --filter @supertool/e2e test:e2e --keep-stack                     # leave the containers up afterwards
pnpm --filter @supertool/e2e report            # open the last HTML report
pnpm --filter @supertool/e2e stack:down        # remove a stack kept with --keep-stack
```

Needs Docker running and ports `3000`, `3001`, `3002`, `3200` and `5433` free. No `.env` file is read or needed: every value the stack needs is a constant in `src/constants/environment.ts`, except the ports, which the runner sets, and the runner fills the build-time placeholders itself when they are not set.

Every command above goes through `scripts/ops/e2e-run.mjs`, which:

- **takes the machine lock `devserver`** (a file under `<git common dir>/supertool-locks/`, shared by all worktrees), so only one run uses `:3000`–`:3002` at a time. A second run waits (30 minutes by default, `SUPERTOOL_LOCK_TIMEOUT_SECONDS`); a lock left by a dead process is taken over. `node scripts/ops/machine-lock.mjs status devserver` shows the holder; `node scripts/ops/machine-lock.mjs run devserver -- <command>` runs anything else that needs the dev-server ports under the same lock;
- **has two port slots** (T-145). `SUPERTOOL_PORT_SLOT=2` moves a run to the ports `3100`, `3101`, `3102`, `3300` and `5533`, the compose project `supertool-e2e-2` and the lock `devserver-2`, so a second checkout does not wait. Always add `--build` there: the address of the API is written into the build of the web app, and the runner refuses a build of another slot. Slot 1 is the default, and the afk loop uses it. Two full suites at once take about as long as one after the other: the second slot is for single specs and visual QA. Remove a kept stack of slot 2 with `docker compose -p supertool-e2e-2 down --volumes`;
- **stops with one line and the command to run by hand** when Docker is not running, a port is held by another process, or the lock times out. It never kills a process it did not start. `SUPERTOOL_E2E_PORT_WAIT_SECONDS=<n>` makes it wait for busy ports instead of failing at once;
- **removes the stack after the run** (`docker compose down --volumes`), whether the suite passed, failed or was interrupted with Ctrl-C. `--keep-stack` keeps it for debugging.

What a run does:

1. Starts the compose project `supertool-e2e` (`docker-compose.yml`): Postgres 16 with the database `supertool_e2e` on `127.0.0.1:5433` (tmpfs, no volume) and the pinned Playwright browser server on `127.0.0.1:3200`.
2. Playwright starts the API (`node dist/main.js`, port 3001) and both tool apps (`next start`, Money Tracker on port 3000, Health and Food on port 3002) from the build output, pointed at the e2e database. It never reuses a server that is already listening. The API runs with `NODE_ENV=development`, because the suite disables the auth rate limit and the API refuses that in production; not with `test`, because better-auth then skips its origin check. The tool apps run with `NODE_ENV=production`. The API has the time zone of the browser of the suite, `UTC` (`APP_TIME_ZONE`), so both have the same "today".
3. `src/setup/global-setup.ts` truncates every table, re-runs the seed and inserts the recurring transactions of the operator (`insert-operator-rules.ts`), so each run starts from the same data.
4. The `setup` project signs in once as the seeded operator and stores the session in `.auth/operator.json`; the `desktop` and `mobile` projects reuse it.
5. The stack is removed.

## Data rules

- **The reset only ever touches the e2e database.** The host and the database name are constants (only the port comes from the runner), and `src/setup/disposable-database.ts`, through which the setup makes every change, refuses to connect or to change anything unless both the URL and the server's `current_database()` end in `_e2e`. Keep both checks if you change the setup.
- **The seeded operator is read-only.** Specs that use the stored operator session (dashboard, export, theme, mobile drawer, recurring transactions, visual) must not create, edit or delete anything, because they run in parallel and the visual baselines depend on that data.
- **Specs that change data use their own account.** Import `accountTest` from `src/support/account-test.ts`: it signs up a fresh user through the UI, finishes onboarding and gives the test a clean, private data set. `importSampleTransactions` loads `src/files/sample-transactions.json` (six March 2024 rows) when a test needs transactions.
- Arrange data through the UI only. Do not call `/api/*` from specs (hard rule 2) and do not write to the database. The one exception is `src/support/create-recipe-with-calories.ts`, because no page can give a recipe a yield yet; it goes away with #517.
- Seed facts the specs rely on: operator `operator@supertool.local`, latest month `2025-02`, busiest month `2024-12` (120 transactions).
- The recurring transactions of the operator are not in the seed: the setup inserts them, because the operator is read-only and the list needs more than one page. 51 active ones start in 2099, one is paused and one is finished, so none of them creates a transaction and the baselines stay. Their facts are in `src/support/operator-rules.ts`; `RHYTHM_LIST` there is the test of the plural forms of the interval in both languages.

## Visual baselines

- `src/specs/visual.spec.ts` compares six screens × light/dark × desktop (1440×900) / mobile (Pixel 7) against the PNGs in `baselines/`, viewport-sized, with `maxDiffPixelRatio: 0.01`.
- **The browser always runs inside the pinned Linux container** (`mcr.microsoft.com/playwright:v<version>-noble`), locally and in CI, and the test runner connects to it (`connectOptions` in `playwright.config.ts`). That is why the baselines have no platform suffix and a macOS run matches CI. Never generate baselines with a locally installed browser.
- Update baselines after an intended UI change, then look at every changed PNG before committing:

  ```bash
  pnpm --filter @supertool/e2e test:e2e:update --build src/specs/visual.spec.ts
  ```

- `test:e2e:update` leaves a baseline whose difference is below the tolerance. After a small intended shift run `test:e2e` with `--update-snapshots=all` instead, and commit only the files of the screens that you changed:

  ```bash
  pnpm --filter @supertool/e2e test:e2e --build --update-snapshots=all src/specs/visual.spec.ts
  ```

- An unexpected diff is a regression until proven otherwise. The HTML report shows expected / actual / diff.

## Writing specs

- One spec file per flow in `src/specs/`. Selectors are roles and labels (`getByRole`, `getByLabel`); add a `data-testid` to app code only when no role or label can identify the element.
- `page.goto('/…')` is Money Tracker; a page of Health and Food starts with `HEALTH_AND_FOOD_URL` (`tools.spec.ts`).
- Assert on English copy; the default locale has no URL prefix.
- No retries (`retries: 0`): a flaky test is a failing test. If a flow cannot be made reliable or the app is wrong, mark it `test.fixme` and record the reason in the task card. Never delete or loosen it silently.
- No fixed waits (`waitForTimeout`). Wait on a URL, a role or a text.
- **An open modal dialog hides the page behind it from `getByRole`.** `toBeHidden()` on a row then passes at once, so it does not prove that the row is gone. Wait for something that exists only after the change, for example the full remaining list.
- **A form field with a saved value is empty until React hydrates the page.** After a `goto`, wait for that value (`toHaveValue`) before `fill()`, or the typed text can land behind it (`src/support/profile-form.ts`). No wait is needed for an empty field or for a date field (`fill()` sets it in one step).
- **`focus()` does not wait until a field is visible.** A streamed form is in the page but hidden for a moment, `getByLabel` finds it there, and the focus and the typed keys are lost. After a `goto`, check `toBeVisible()` before `getByLabel(…).focus()`. `getByRole` skips hidden elements, so it waits by itself.
- The package has no unit tests, and `turbo.json` keeps `pnpm test` from building both apps for it. Remove that override when a `test` script that needs the builds is added.
- Mobile-only specs are listed in `MOBILE_SPEC_PATTERN` in `playwright.config.ts`.

## Upgrading Playwright

The version appears in three places that must match exactly: the `@playwright/test` catalog entry in `pnpm-workspace.yaml`, and the image tag and `playwright@<version>` in `docker-compose.yml`. After a bump run the suite; regenerate baselines only if the new browser build renders differently. `pnpm docker:clean` removes the Playwright images of the old version.

`pnpm playwright-cli`, the browser of the visual QA (`docs/ai/knowledge/visual-qa.md`), is part of the same version, and `.playwright/cli.config.json` sets it up. It runs the headless Chromium of the machine, so after a bump that has to be installed again (`apps/storybook/AGENTS.md`). Its captures are never baselines.
