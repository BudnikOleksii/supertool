# Tasks

Scenario names refer to `specs/operations/spec.md`. Every step is test-first: write the test, see it fail for the stated reason, then make it pass. A test marked "regression guard" passes on `main`; do not contrive a failure for it, and name it as a guard in the PR body.

Files that change:

- `apps/api/src/modules/health/health.controller.ts`, `health.controller.spec.ts` and `health.client.spec.ts`
- `apps/api/test/integration/health.integration.spec.ts` (new)
- `packages/shared/core/src/app-error/http-status-code.ts`
- `packages/shared/src/generated/**` (generated, never by hand)
- `apps/api/AGENTS.md`, `docs/architecture/target-architecture.md`, `docs/modernization/decisions.md`, `docs/sdd/spec.md`, `docs/modernization/tasks/DEBT-03-concurrency-multi-instance.md`
- at archive time, `docs/specs/operations/spec.md` (new) and this folder

`apps/api/openapi.json` is git-ignored: it is rebuilt, not committed. `health.service.ts` and `health-response.dto.ts` do not change.

Boot one app per spec file. The better-auth pool is a module singleton, so closing a second app in the same file calls `end()` on it twice and rejects.

## 1. Status code

Steps 1.2 to 1.5 write every test of the status code before 1.6 implements it. Until 1.6 the API still behaves as on `main`, so a red test there is the proof that it fails on `main`.

- [x] 1.1 Add `ServiceUnavailable: 503` to `HTTP_STATUS_CODE`; the tests and the controller use it. `@supertool/core` resolves to its `dist` at run time, so the API sees the new entry only after `core` is rebuilt. `pnpm turbo run test --filter=@supertool/api --force` does that by itself; before a single-file vitest run, run `pnpm --filter @supertool/core build`.
- [x] 1.2 New `health.integration.spec.ts` with the helpers of `docs/ai/knowledge/testing.md`. Case: real Postgres, `GET /api/v1/health` is 200 with exactly the `ok` / `up` body (scenario "The database is reachable"). Regression guard.
- [x] 1.3 In the same file, one case that asks for 200, stops the Postgres container and asks again: 503 with exactly the `degraded` / `down` body (scenario "The database goes away while the API runs"). It is the last case of the file. Fails on `main`: 200. Send no request that uses the auth pool in this file, because that pool has no `error` listener. `stopIntegrationApp` may stop the container again in `afterAll`; a second `stop()` does nothing.
- [x] 1.4 Cases in `health.controller.spec.ts`: a `degraded` / `down` report sets the status 503 on the response and is returned unchanged (fails on `main`: no status is set); an `ok` / `up` report leaves the status alone (regression guard). The existing case calls `controller.check()` without an argument, which stops compiling after 1.6: turn it into the `ok` / `up` case, with a response stub.
- [x] 1.5 Rework `health.client.spec.ts` so that its result does not depend on a Postgres that happens to listen on the developer's machine: boot `AppModule` once with `HealthRepository` overridden by a `ping` mock, and set the mock per case. Cases through the generated client:
  - ping resolves: status 200, `data` equals the `ok` / `up` body, `error` is `undefined`. Regression guard.
  - ping rejects with an error whose message names a host and a user: status 503, `error` equals exactly the `degraded` / `down` body, `data` is `undefined` (scenario "The database error is not exposed"). Fails on `main`: 200.
- [x] 1.6 Implement in the controller: inject the response with `@Res({ passthrough: true })`, typed by a small local interface like `ExportHttpResponse` in `transactions.controller.ts`, and set 503 when the report says that the database is down. Do not throw an exception: the global filter would turn the body into the error envelope.

## 2. Contract and generated client

- [x] 2.1 In `health.client.spec.ts`, a case on `buildOpenApiDocument(app)`: the responses 200 and 503 of `/api/v1/health` both refer to `HealthResponseDto` (scenario "Both answers are in the contract"). Fails on `main`: no 503.
- [x] 2.2 Add `@ApiServiceUnavailableResponse({ type: HealthResponseDto })` to the controller.
- [x] 2.3 Keep the type assertions on `data` and its two fields, and add the same for `error`: `HealthResponseDto | undefined`. `pnpm type-check --force` fails until the client is regenerated, because `error` is `unknown` today.
- [x] 2.4 Regenerate with `pnpm turbo run generate:client --force` and commit `packages/shared/src/generated/**`. Expected: the new types `HealthCheckErrors` and `HealthCheckError` in `types.gen.ts`, both names in the type export list of `index.ts`, `HealthCheckErrors` in the import line of `sdk.gen.ts`, and `HealthCheckErrors` instead of `unknown` in `HealthApiService.healthCheck`. Any other difference is a finding to explain.

## 3. Living docs

- [x] 3.1 `docs/modernization/decisions.md`: add T-100 between T-99 and T-110. A ninth capability, `operations`, covers the behaviour of the API that starting and monitoring it depends on, not a screen: the health endpoint now, the checks of the configuration at start-up later. It refines T-56 and T-57; source `User 2026-12-22`. Add `operations` (T-100) to the capability list of T-56, next to `navigation` (T-57).
- [x] 3.2 `docs/architecture/target-architecture.md` §15: a table row for `operations` after `navigation` (no feature slice, no surface; say that the code is in `apps/api`), and a note like the one for `navigation` that says why it is a capability although it is not a user-facing area (T-100). Keep the definition in the first paragraph true with a short reference to that exception.
- [x] 3.3 `docs/sdd/spec.md` §9.1: the sentence "A capability is a user-facing area, not a code slice" gets the same exception (T-100).
- [x] 3.4 Search the living docs for other lists of the capabilities by name (not `docs/history/` and not the archive). None was found when this was written: the lists in `ws3-architecture.md` and the ARCH cards name slices and surfaces.
- [x] 3.5 `apps/api/AGENTS.md`, "HTTP contract": the 503 of `GET /api/v1/health` is not the error envelope; its body is `HealthResponseDto`. Do not call it the only exception: better-auth answers the errors under `/api/v1/auth/*` in its own shape.
- [x] 3.6 `DEBT-03`, row 10: the verdict becomes done in #152, with one clause on what was done.

## 4. Archive

- [x] 4.1 Create `docs/specs/operations/spec.md` (`docs/sdd/spec.md` §9.1 format): title `# Operations`; a one-paragraph `## Purpose` (the behaviour of the API that starting and monitoring it depends on, not a screen; the file holds the requirements added by stories so far); `## Requirements` with both requirements of the delta, unchanged.
- [x] 4.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-health-endpoint-answers-503-when/` and add one `../` to the two `../../modernization/` links in `proposal.md`.

## 5. PR body notes

- [x] 5.1 Name the tests that fail on `main` (1.3, the 503 cases of 1.4 and 1.5, 2.1) and the regression guards (1.2, and the 200 cases of 1.4 and 1.5).
- [x] 5.2 State the drift class `regenerated` when the diff is the one expected in 2.4: `sdk.gen.ts` changes existing lines, so it is not `additive-only`.
- [x] 5.3 A true `Knowledge delta:` line that lists the docs of section 3, and the note that the PR needs the `approved` label (risky path).

## 6. Gates

Export the placeholder environment of the top-level `env:` block of `.github/workflows/ci.yml` first (phase rules). The integration specs need Docker.

- [x] 6.1 `pnpm turbo run test --filter=@supertool/api --force`
- [x] 6.2 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm lint:arch`
- [x] 6.3 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`
- [x] 6.4 `pnpm turbo run generate:client --force`, then `git status --porcelain -- packages/shared/src/generated` is empty
- [x] 6.5 `pnpm afk:specs check`
