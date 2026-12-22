# Tasks

Scenario names refer to `specs/operations/spec.md`. Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "regression guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/app/env.schema.ts` and `env.schema.spec.ts`
- `apps/api/test/integration/build-output.integration.spec.ts`
- `apps/e2e/src/constants/environment.ts`
- `apps/api/AGENTS.md`, `apps/e2e/AGENTS.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`
- at archive time, `docs/specs/operations/spec.md` and this folder

`apps/api/src/auth/auth.ts` does not change. If it turns out that it must, stop and say why in the report: it is a risky path.

## 1. The refusal

- [x] 1.1 `env.schema.spec.ts`: `parseEnv` throws for `NODE_ENV=production` with `AUTH_RATE_LIMIT_DISABLED=true`; assert the variable name and the reason in the message (scenario "The rate limit is disabled in production"). Fails on `main`: nothing is thrown.
- [x] 1.2 `env.schema.spec.ts`: `true` is accepted and kept with `development` and with `test` (scenario "The rate limit is disabled outside production"). Regression guard.
- [x] 1.3 `env.schema.spec.ts`: `false` and no value are accepted with each of the three `NODE_ENV` values, and the result is `false` (scenario "The rate limit is not disabled"). Regression guard.
- [x] 1.4 `build-output.integration.spec.ts`: start `main.js` of the fresh build with `execFile` and the refused pair; it exits with a non-zero code and its stderr names `AUTH_RATE_LIMIT_DISABLED` (scenario "The API process does not start"). Pass a complete explicit environment instead of spreading `process.env`, a `DATABASE_URL` on a local port where nothing listens so that no real database can be migrated or seeded, and a `timeout`. Fails on `main`: the process ends on the database connection and does not name the variable. Assert the name, not only the exit code, which is non-zero on `main` too.
- [x] 1.5 Implement in `env.schema.ts`: a `.refine` on the object with the `path` `AUTH_RATE_LIMIT_DISABLED`, so that `parseEnv` prints the name, and a message that gives the reason. Zod runs it only when every single variable is valid; that is fine, because the environment is refused either way.

## 2. The e2e API

- [x] 2.1 `apps/e2e/src/constants/environment.ts`: `NODE_ENV: 'development'` in `API_ENVIRONMENT`. Leave the web server in `playwright.config.ts` on `production`. No new test: after 1.5 the suite cannot start its API without this step, and `pnpm push` runs the suite.
- [x] 2.2 Check again that no spec depends on a row of the table in `proposal.md` (search `apps/e2e/src` for `docs`, `/error` and direct API calls).

## 3. Docs

- [x] 3.1 `apps/api/AGENTS.md`, "Configuration and environment": `AUTH_RATE_LIMIT_DISABLED=true` is refused with `NODE_ENV=production`; it is for the test suites, and there is no bypass.
- [x] 3.2 `apps/e2e/AGENTS.md`, step 2 of "What a run does": the API runs with `NODE_ENV=development`, because the suite disables the auth rate limit and production refuses that; not `test`, because better-auth then skips its origin check. The web app runs with `production`.
- [x] 3.3 `DEBT-03`, row 6: the verdict becomes done in #157, with one clause on what was done. In the bullet above the table that names items 6 and 10 as stories, say that item 6 is done too.

## 4. Archive

- [x] 4.1 Append the requirement of the delta, unchanged, to `docs/specs/operations/spec.md`.
- [x] 4.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-refuse-disabled-rate-limit-production/` and add one `../` to the two `../../modernization/` links in `proposal.md`.

## 5. PR body notes

- [x] 5.1 Name the tests that fail on `main` (1.1, 1.4) and the regression guards (1.2, 1.3).
- [x] 5.2 Quote the e2e output of `pnpm push`.
- [x] 5.3 State the drift class `no-op`: neither the OpenAPI document nor the generated client changes.
- [x] 5.4 A true `Knowledge delta:` line that lists the docs of section 3. Say that no risky path is touched, although the backlog marks the story as risky.

## 6. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 6.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 6.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 6.4 `pnpm turbo run generate:client --force`, then `git status --porcelain -- packages/shared/src/generated` is empty
- [x] 6.5 `pnpm afk:specs check`
