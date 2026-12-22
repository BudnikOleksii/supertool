---
id: ARCH-05
title: Wave 2 — ports & adapters (env + app-shell skeleton first, then error-reporter, backend-api, auth, port-fakes)
workstream: WS3
status: done
depends_on: [ARCH-04]
touches: [packages/adapters/, packages/shared/core/src/ports/, packages/shared/core/src/api-contract/, packages/app-shell/ (composition roots), packages/port-fakes/, packages/shared/ (legacy generated), packages/next-shared/, packages/widgets/ (auth client), apps/money-tracker/src/, .github/workflows/ci.yml (client-drift), turbo.json]
size: L
human_gate: false
---
## Goal
Every vendor SDK and global (`process.env`, the API client, the auth client, cookies of the incoming request) is reached only through a port, and the port is implemented by exactly one adapter package.

## Context
- `docs/architecture/target-architecture.md` §5 (ports with sketched interfaces, adapters, composition roots, who may touch ports), §7 (server reads and actions), §9 (error model); `docs/architecture/inventory.md` §1 (the vendor greps and file lists).
- Decisions: T-16 (generated client split), T-40 (ports as parameters, bindings in `app-shell`), T-41 (`BackendApi` shape), T-46 (`ErrorReporter`), T-48 (`process.env`), T-52 (`port-fakes`), T-54 (`AppError`). T-22: PRs touching `adapter-auth` or `api-contract/` need a human.
- `_sources/arch-2-approach.md` "Порти та адаптери"
- `_sources/arch-3-migration-plan.md` waves 4–14 (ordering: EnvConfig first because adapter factories take `envConfig`; ErrorReporter before the transport, because the transport takes `errorReporter`)
- pdfaid `docs/ai/knowledge/ports.md`, `packages/adapters/*`, `@docs-ui/port-fakes`

## Sub-tasks (one agent each; 05a first, then 05b–05d in parallel, 05e last)
- **05a — env + app-shell skeleton.** **Done, see "Outcome — 05a".**
  - `EnvConfig` port + `@supertool/adapter-env`, the only `process.env` reader besides root `*.config.ts` files (T-48), parsed with zod. Remember turbo `globalEnv`.
  - `@supertool/app-shell` with `src/composition/`: `createServerPorts()`, `getServerPorts()` (`cache`), the `ServerPorts` / `ClientPorts` / `ProxyPorts` registry types in `core/ports`. `createServerPorts()` is the only importer of `next/headers`.
  - app-shell is the only importer of adapters.
- **05b — error-reporter**: **Done, see "Outcome — 05b".** `ErrorReporter` port + console adapter (T-46). `on-translate-error.ts` reports through it.
- **05c — backend-api**: **Done, see "Outcome — 05c, part 1" and "part 2".**
  - Spike first: hey-api writes one output directory per run. Decide between two generation runs and one run plus a relocation step; the check is that a regenerated tree equals the committed tree and the `client-drift` CI job stays green.
  - `types.gen.ts` → `core/src/api-contract/`; `sdk.gen.ts`, the fetch client and `openapi-ts.config.ts` → `@supertool/adapter-backend-api` (T-16).
  - `BackendApi` port (one member per OpenAPI tag, T-41) + `createBackendApi({ apiUrl, cookieHeader, errorReporter })`; every non-2xx and network failure becomes `AppError`.
  - Switch the 27 files of `apps/money-tracker/src/actions/` to `createServerPorts()` / `getServerPorts()` from `app-shell` (a legal `apps → app-shell` edge; they stay in the app until ARCH-08). Delete `create-server-api-client.ts`.
  - CLAUDE.md hard rule 2 is restated as "API only through the `BackendApi` port".
- **05d — auth**: **Done, see "Outcome — 05d".** `AuthGateway` (client) + `ServerSession.clearSessionCookies` (server) + the proxy session-cookie check, all in `@supertool/adapter-auth` (better-auth client from `packages/widgets`, `better-auth/cookies` from `proxy.ts`, the cookie purge from `delete-account.ts`). `PortsProvider` + `usePorts()` (`lib/ports-context` declaration, value in `app-shell`); the three auth forms and the sign-out handler switch to `usePorts().auth`.
- **05e — port-fakes**: **Done, see "Outcome — 05e".** `@supertool/port-fakes` with a typed fake of every port (T-52).

Not created, because the inventory found no use: `adapter-cookies`, `adapter-key-value-store`, a `Notifier`. Their ban rules are active anyway.

## Rules
- Each adapter is a package that depends only on `@supertool/core` and is depended on only by `@supertool/app-shell` (T-06).
- Each sub-task switches every consumer of that vendor to the port in the same PR, and removes the matching suppressions.
- Each port gets an entry in `docs/ai/knowledge/ports.md` (how to get it, what is no longer allowed directly), plus an `AGENTS.md` update (T-09).

## Acceptance criteria
- The ARCH-02 vendor-isolation rules have zero suppressions for this vendor.
- `packages/shared` (legacy) is deleted at the end of 05c; `packages/next-shared` is deleted too: since 05b it holds only `src/client/`.
- Gates, e2e and `check-fixtures` are green.

## Follow-ups (found by ARCH-01; handle inside the sub-task named)
- `packages/next-shared/src/client/create-browser-api-client.ts` is dead code (its only importer is its own test): delete it and its test in 05c, do not migrate it.
- The hey-api single-output-directory spike above is the first step of 05c; if neither split works without hand edits to generated files, stop and ask the human before changing T-16.

## Carried-over debt (from DEBT triage)
Moved here by the triage of 2026-12-21 (T-66). Each line is an acceptance item of the sub-task or slice named: fix it with a test while the code is moved, or close it with a one-line reason in the DEBT card. The full text of an item is in its DEBT card.

**05c — backend-api**
- DEBT-01 #1 — no automated test covers the landing with the API unreachable (it renders today; verified by hand on 2026-12-21). **Done.**
- DEBT-01 #4 — `fetch-category-list` drops the error and returns `[]`, so an API failure renders the empty state. **Done.**
- DEBT-01 #5 — read actions return `null` for every error (`fetch-transaction`, `fetch-profile`, `fetch-profile-locale`, `fetch-latest-transaction-date`), so a 401 or 500 looks like "not found". **Done.**
- DEBT-01 #6 — `UNAUTHORIZED` is a dead end on mutation surfaces: one cross-cutting pattern in the `toActionState` helper. **Decided** (owner, 2026-12-22): the surface shows a message with a sign-in link, not a redirect, so the values typed into the form are not lost. The text lands in both locales. **Done.**
- ARCH-04 review (PR #151) — `convertToAppError` keeps the message of an unexpected error and `toActionState` copies it into the state sent to the browser: leave `message` out for `UNKNOWN`, with a test, before the first caller lands. **Done.**
- DEBT-05 #23 — the latest-transaction lookup borrows the list's default sort constants; give it dedicated ones. **Done.**
- `health.client.spec.ts` of `apps/api` (owner, 2026-12-22) — it calls the endpoint over plain HTTP instead of the generated client; the generated client is tested in `@supertool/adapter-backend-api`. The `devDependency` of `apps/api` on the legacy `@supertool/shared` goes away with it. Do this after story #152, which changes the health module, is on `main`. **Done.**

**05d — auth**
- DEBT-04 #7c — the cookie clear after account delete does not match `__Secure-` / `__Host-` prefixed names; latent until HTTPS. **Done.**
- DEBT-01 #2 — the `AuthGateway` maps a network rejection to a typed error, so the auth forms (ARCH-08 `auth`) can show the localized `generic` message. **Done**, the forms included.

## Outcome — 05a (2026-12-22)

- `packages/shared/core/src/ports/` has `env-config` (`EnvConfig { apiUrl }`) and `registry` (`ServerPorts { env }`).
- `packages/adapters/env` (`@supertool/adapter-env`): `createEnvConfig()` reads `API_URL` when it is called, trims it and throws an error that names it when it is missing or not an absolute http(s) URL. No default.
- `packages/app-shell` (`@supertool/app-shell`): `createServerPorts()` and `getServerPorts()` in `src/composition/`, both marked `import 'server-only'` (§6 of the architecture document). `pnpm-workspace.yaml` lists `packages/adapters/*`; `server-only` is in the catalog.
- `apps/money-tracker/src/env.ts` is deleted. Its only importer, `next.config.ts`, keeps the parse with the localhost default of the rewrite (T-48). Limit `adapter-boundaries/process-env` of `apps/money-tracker`: 1 → 0.
- `docs/ai/knowledge/ports.md` lists the ports that exist; every sub-task adds its row.
- Checked with a temporary page and route handler in `apps/money-tracker`, removed afterwards: `next build` passes without `API_URL`; the standalone server reads the value at runtime; without it the call fails with the error of the adapter; `getServerPorts()` returns one container per render and a new one outside a render; a client component that imports the composition root fails the build.

### Deviations from the sub-task text

- **One consumer of `process.env` stays: `packages/next-shared/src/client/create-server-api-client.ts`**, with its limit of 1. 05c deletes it together with its 27 callers; moving it to the port now would change those callers twice.
- **`ClientPorts` and `ProxyPorts` are not there**, and `ServerPorts` has only `env`. The sub-task that brings the first member of a type creates the type: 05b, 05c or 05d.
- **`createServerPorts()` is synchronous and does not import `next/headers`**: no member needs the cookies before 05c.
- **`apps/money-tracker` does not call the server containers yet**; 05c brings the first callers. `transpilePackages` needs no entry: Turbopack transpiles workspace packages by itself, the adapter reached through `app-shell` included (Next.js docs, confirmed by the build above).

### Follow-ups

- `next-boundaries/server-only-marker` looks at `app-shell/src/composition/server*`, so it does not see `create-server-ports.ts` and `get-server-ports.ts`. Extend the rule, its fixtures and row 25 of §14 to these names. **Done** in 05b.

## Outcome — 05b (2026-12-22, same PR as 05a)

- `ErrorReporter { report(error, context?) }` in `packages/shared/core/src/ports/error-reporter.ts`; `ServerPorts` has `errorReporter`.
- `packages/adapters/error-reporter` (`@supertool/adapter-error-reporter`): `createConsoleErrorReporter()`, one `console.error` per report with the error object itself.
- `packages/app-shell/src/composition/create-error-reporter.ts`: a root of its own, because the next-intl request config runs during `next build`, where `createServerPorts()` fails without `API_URL`.
- `on-translate-error.ts` and `get-translation-message-fallback.ts` moved from `packages/next-shared` to `packages/app-shell/src/i18n/`, their target in the inventory; the first is now `createTranslateErrorHandler(errorReporter)`. `apps/money-tracker/src/i18n/request.ts` uses both: the first caller of `app-shell`.
- `packages/next-shared` holds only `src/client/` and no longer declares `next`, `next-intl`, `react` and `react-dom`. 05c deletes the whole package.
- `next-boundaries/server-only-marker` covers every entry of `src/composition/` with the word `server` in its name.
- Limits: `packages/next-shared` `console` 1 → 0 and `allowed-modules` 2 → 0, `apps/money-tracker` `layer-direction` 129 → 127. Total over 05a and 05b: 387 → 381.
- Checked in the running app with a message key removed for the test: `next build` passes without `API_URL`; `/sign-in` and `/uk/sign-in` answer 200 and show the key as the fallback; the log has the error with its code, key, locale and stack.

### Deviation from the sub-task text

- **The log of a translation error changed its form**: the error object with its stack and `{ scope: 'translation' }` instead of one formatted line. Code and description are part of the error.

## Outcome — 05d (2026-12-22)

- `packages/shared/core/src/ports/` has `auth-gateway` (`AuthGateway`, `AuthResult`, the input types), `server-session` (`ServerSession`), and in `registry` the member `session` of `ServerPorts`, `ClientPorts { auth }` and `ProxyPorts { checkHasSessionCookie }`.
- `packages/adapters/auth` (`@supertool/adapter-auth`): `createAuthGateway({ errorReporter })`, `createServerSession({ cookieStore })` and `checkHasSessionCookie(request)`, one file per runtime. `apps/money-tracker` and `packages/widgets` no longer depend on better-auth.
- `packages/shared/lib/src/ports-context/`: `PortsContext` and `usePorts()`. `packages/app-shell`: `PortsProvider`, `createClientPorts()`, `createProxyPorts()`; `createServerPorts()` and `getServerPorts()` are async and give `session` the cookie store of the request.
- The three forms and the sign-out handler use `usePorts().auth`, `proxy.ts` uses `createProxyPorts()`, `delete-account.ts` is the first caller of `createServerPorts()`.
- Limits: `adapter-boundaries/auth-sdk` is 0 everywhere (`apps/money-tracker` 1, `packages/widgets` 2 before); with the auth client gone, `slice-public-api` of the app 1 → 0, `no-cross-slice-import` 12 → 9 and `slice-segments` 17 → 16 of `packages/widgets`. Total: 381 → 373.
- Checked: the e2e suite, and by hand in Chromium against the built app: change password, delete account over HTTP and over HTTPS (better-auth then issues `__Secure-` cookies), sign-in with the API down, a network rejection in the three forms and in sign-out, the rate limit, a protected page without a session with and without `/uk`. The browser bundle holds no server-session or proxy code.
- e2e covers the behaviour above the mocks: sign-in, sign-up and change-password whose request is aborted, and the `Set-Cookie` headers of an account delete with prefixed cookies in the browser. `docs/specs/settings/spec.md` has the two requirements for change-password and account delete.

### Behaviour changes

- A network rejection in an auth form shows the `generic` message and enables the button again (DEBT-01 #2), and it is reported to the console.
- A failed sign-out is reported. The user still goes to the sign-in page, as before.
- Account delete also deletes the prefixed auth cookies (DEBT-04 #7c). An `API_URL` that is set but is not an http(s) URL now stops the action with the error of `adapter-env` before the API call.

### Deviations

- **`ClientPorts` has no `errorReporter`**: no client component would read it. The sketch in §5 is changed.
- **`PortsProvider` builds the client ports when its module loads**, not inside the component: the auth client was built that way before. `useState` would build them again on every mount, and twice under Strict Mode; the lint rule `react/hook-use-state` rejects a state without a setter too.
- **An error answer of sign-in, sign-up and change-password is not reported**, a 5xx included; only a rejected request is. The form shows its message, as before.
- `packages/widgets/vitest.config.mts` ran only `*.test.tsx`, so `get-auth-error-message-key.test.ts` never ran. It runs now.

## Outcome — 05c, part 1 (2026-12-22)

The split of the generated client, the port and the adapter. No consumer is switched: the 27 server actions, the `backendApi` member of `ServerPorts`, the debt items and the deletion of `packages/shared` and `packages/next-shared` are part 2.

- **The split works without a hand edit, so T-16 stands.** `packages/adapters/backend-api/openapi-ts.config.ts` exports two jobs. Job 1 (`@hey-api/typescript`) writes `types.gen.ts` to `packages/shared/core/src/api-contract/`; the file is byte-equal to the legacy one. Job 2 (fetch client and SDK) writes to `src/generated/` of the adapter. Its option `module.resolve` points the imports of `./types.gen` at `@supertool/core/src/api-contract/types.gen`, and its `postProcess` deletes the second `types.gen.ts`; when that file is missing, the run fails.
- `pnpm generate:client` (new root script, `turbo run generate:client`) builds the API and regenerates everything, the legacy copy included. Two runs in a row leave no diff.
- `BackendApi` in `packages/shared/core/src/ports/backend-api.ts`: `transactions`, `categories`, `analytics`, `users`.
- `@supertool/adapter-backend-api`: `createBackendApi({ apiUrl, cookieHeader, errorReporter })`. The error mapping and what is reported are in its `AGENTS.md`.
- The tests run against a real local HTTP server. They include what `health.client.spec.ts` of `apps/api` checks of the client, so part 2 can turn that spec into plain HTTP.
- The ignore lists of oxfmt, oxlint, lint-staged, CodeRabbit and the architecture contour cover both generated directories. `scripts/ops/changed-areas.mjs` starts `client-drift` for a change of the adapter.
- Checked with a temporary route handler in `apps/money-tracker`, removed afterwards: `next build` type-checks and bundles the adapter source, and the standalone server reads a list, a file export, an upload and a 502 through it.

### Deviations from the sketch in §5

- `users.me` resolves with `UserResponseDto`, not `UserResponseDto | null`: the contract has no `null` answer. "Not signed in" is an `AppError` with `UNAUTHORIZED`.
- `transactions.export` resolves with `{ content: Blob, fileName: string | undefined }`: the action needs the name from `Content-Disposition`. The MIME type is `content.type`.
- `categories.remove(id, body)` takes the `DeleteCategoryDto`, which the contract requires.
- `getTopCategories` has its own query type with `limit`, and the DTO names are those of the contract (`TrendResponseDto`, `TransactionImportPreviewResponseDto`, `TransactionImportResponseDto`).
- `client/` and `core/` of the generated output start with `// @ts-nocheck`: they do not compile with `exactOptionalPropertyTypes`, and the packages that import the adapter source have that option on.
- The adapter is on the `nest-ts6` catalog, like `packages/shared` before it: the generator does not run on TypeScript 7 (T-61).

### For part 2

- `client-drift` in `.github/workflows/ci.yml` still compares only `packages/shared/src/generated`. It has to compare the two new directories.
- The CSV export of the API starts with a UTF-8 BOM. The action reads the body as text today, which drops it; `content.text()` drops it too.

## Outcome — 05c, part 2 (2026-12-22)

- `ServerPorts` has `backendApi`. `createServerPorts()` reads the cookies once, before the environment, and gives them to the backend adapter and to `session`. A cookie header with illegal characters becomes an `AppError` without the value.
- The 27 files of `apps/money-tracker/src/actions/` call the port: mutations through `createServerPorts()`, reads through `getServerPorts()`. Every type import comes from `@supertool/core/src/api-contract/types.gen`.
- `packages/app-shell/src/guards/resolve-read-failure.ts`: the one `catch` of the reads. `packages/widgets/src/action-error/`: `ActionErrorMessage` and `SessionExpiredMessage`, the one presentation of an action error (T-113).
- `packages/shared/{src,package.json,…}` and `packages/next-shared` are deleted. `health.client.spec.ts` calls the endpoint over plain HTTP. The exception of T-76 for the legacy package in API tests is deleted with its fixture.
- Limits: `backend-sdk`, `cookies` and `process-env` are 0 everywhere; `unclassified-package` is left for `@supertool/shell` only; `layer-direction` of the app 127 → 2. Total: 373 → 184.
- `client-drift`, the risky paths of afk, the reviewer skill and `docs/sdd/spec.md` name the two generated directories.
- Living specs: `settings`, `categories`, `import-export` and `dashboard` have the changed behaviour. `transactions` and `onboarding` have no spec file yet; ARCH-08 creates them.

### Behaviour changes

- An expired session on a form or an action shows "Your session has expired. Sign in again to continue." with a link, in place of a text without a link. The typed values stay.
- The proxy lets a server action without a session cookie through. Before, it answered with a redirect to sign-in, and the typed values were lost.
- A password change with an expired session shows this message instead of the generic error.
- A read that fails with 401 redirects to sign-in, on the cards of the dashboard and on the transaction lists too, which showed their error card before.
- When the categories or the transaction cannot be read, the category list and the category and transaction forms show the generic error of the page. Before, the list looked empty and the edit pages redirected as if the record did not exist.
- The downloaded CSV starts with the UTF-8 byte order mark that the API sends.

### Deviations

- **`ActionErrorMessage` is in `widgets` and `resolveReadFailure` in `app-shell/src/guards`**, not in the app: the §6 allow-list permits next-intl there, and every tool app needs them.
- **`toActionState` holds no pattern for `UNAUTHORIZED`**, although DEBT-01 #6 names it: the state carries the code, and the component decides what to show.
- **The change-password form gets the message as a prop**: `packages/widgets` still counts `components` as one slice, so an import would be a cross-slice import.
- **`packages/shared/lib/src/ports-context/ports-context.test.tsx` keeps its inline fake**: `lib` may not import `port-fakes` (§2).

### Left as it is, needs a product decision

Owner: the slice named.

- A protected page or the onboarding whose profile read fails with something other than 401 still redirects to sign-in: no page-level error screen exists (ARCH-09 `09c`, guards).
- The filter of the transaction list shows no categories when their read fails, and the by-category page falls back to its generic title (ARCH-08).
- When the lookup of the latest transaction fails, the period falls back to the current month (ARCH-06 `06b`).
- The sign-in link opens in the same tab and sign-in ends on the dashboard, so the typed values are lost after the click (ARCH-08 `auth`).

## Outcome — 05e (2026-12-22)

- `packages/port-fakes` (`@supertool/port-fakes`, T-52): `createFakeServerPorts`, `createFakeClientPorts`, `createFakeProxyPorts`. It depends on `core` only and does not import vitest, because Storybook runs it in a browser. The tests of the app and of the widgets and the stories of the auth forms use it.
