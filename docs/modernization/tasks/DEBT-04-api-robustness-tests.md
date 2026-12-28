---
id: DEBT-04
title: Carried-over debt — API robustness and test hardening
workstream: backlog
status: issue
issue: 241
depends_on: []
touches: [apps/api/src/modules/, apps/api/src/shared/dtos/, apps/api/test/]
size: M
human_gate: false
---
## Goal
Close the small robustness gaps in API modules and make the tests that guard them fail when they should.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- The API is not touched by the frontend migration, so the open items become small, independent stories of the team-lead pilot (list in [ws4-sdd.md](../workstreams/ws4-sdd.md), "Pilot backlog").
- Item 2 changes behaviour: a `dateFrom` that is not the first day of a month is rejected with 400 instead of silently widening the window. The frontend already sends the first of the month.
- Items 4 and 12 depend on DEBT-05 #10: the bulk-delete re-selection path is dropped (T-68), which leaves a guard and a cap test.
- Item 7 was resolved by reading the PRs (below).

## Items — API behaviour
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 1 | The breakdown CTE (`category_roots`) drops any category whose ancestor chain does not reach a user-owned root, while the summary query still counts it, so breakdown and summary could diverge. Unreachable through the app today (write-time guards). Tolerate unrooted categories or add a reconciliation assertion. | 3-2 | `modules/analytics/analytics.repository.ts` | closed: unreachable through the app (write-time guards); reopen if a write path can create an unrooted category |
| 2 | Trend SQL uses `date_trunc('month', dateFrom)` as the series start, so a mid-month `dateFrom` pulls transactions from before the requested start. Safe only because the frontend sends first-of-month. Document or enforce. | 3-3 | `modules/analytics/analytics.repository.ts` | done in #143 (PR #144): a `dateFrom` that is not the first of a month is rejected with 400 (T-68) |
| 3 | `firstName` / `lastName` are not trimmed server-side: a direct PATCH with whitespace composes an empty or double-spaced `name`. A cleared last name is stored as `''` while sign-up and the backfill store `NULL`. | 7-1, retro 7 action 7 | `modules/users/dtos/` | done in #111 (PR #120) |
| 4 | `bulkDelete` service has no own empty-`idList` guard. Do it together with the re-selection decision in DEBT-05 item 19. | 6-2, retro 6 action 3 | `modules/transactions/` | done in #149: an early return for an empty `idList` (no repository call, no cache invalidation) with a unit test; re-selection was dropped (T-68) |
| 5 | CSV export formula-injection guard is first-character only: leading whitespace (` =CMD`) is not neutralized. The guard is also applied to `Amount`, where it can never trigger. | 6-3 (retro 6) | `modules/transactions/` export | done in #138 (PR #142): the guard also covers a formula after leading whitespace; `Amount` is never guarded |
| 6 | Migration `0007` backfill SQL splits odd-whitespace names differently from `splitFullName`. One-time DDL, already applied: record only, no action unless names look wrong. | 7-1 (retro 7) | `database/migrations/` | closed: one-time DDL, already applied; record only by its own text |
| 7 | Six non-blocking findings of the 7-3 (delete account) review and four of the 6-4 (search) review were approved but never itemized in the story records. They live only in the review threads of PR #49 and the 6-4 PR. Read them and add the still-valid ones here. | retro 6, retro 7 | GitHub PR threads | closed: itemized below as 7a–7h (2026-12-21) |

## Items — tests
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 8 | No Testcontainers coverage for the two trend empty states (null `defaultCurrency`; all-zero window with a real currency). | 3-3 | `apps/api/test/integration/` | done in #149: both empty states are covered through the service in `analytics.integration.spec.ts` |
| 9 | The migrate-on-boot test resolves migrations from `src/`, not the `dist/database/migrations` path the container boots from. A broken `nest-cli.json` assets glob would pass every test. Assert that `dist` holds the SQL and `meta/_journal.json`. | 1-7 | `test/integration/migrate-on-boot.integration.spec.ts`, `nest-cli.json` | done in #149: `build-output.integration.spec.ts` builds the API into a temporary directory and compares the SQL files and the journal with `src/` |
| 10 | The second-user isolation assertion queries with `HIGH_LIMIT = 1000`; if the window ever exceeds 1000 rows the test can pass by truncation. Assert on a count or a narrow window. | 2-2 | `test/integration/transactions.integration.spec.ts` | done in #149: the test also asserts the operator's `total`, which the limit does not cut, against a count |
| 11 | `stopIntegrationApp` uses `Promise.all` on `pool.end()` before `container.stop()`; one rejection leaks the container. Use `allSettled` or `try/finally`. | 7-1, retro 7 action 7 | `test/helpers/integration-app.ts` | done in #149: every step runs, the container is always stopped and the first error is rethrown; covered by `integration-app.spec.ts` |
| 12 | Bulk-delete test placement gaps: the 100-id cap is asserted at DTO/action level, not in the integration layer; by-category partial-failure re-selection is not exercised end to end. | 6-2 (retro 6) | API + frontend tests | done in #149: the cap is covered over HTTP in `transactions-bulk-delete.integration.spec.ts`. The partial-failure re-selection part was dropped with DEBT-05 #10 (T-68) |
| 13 | Security-middleware tests: negative compression tests assert only the missing `content-encoding` header (also assert the body is uncompressed valid JSON); no HTTP-level test that the export `Content-Disposition` / truncation header survives gzip; the HSTS check `toContain('max-age=')` passes for `max-age=0`; `rawGet` has no timeout. (The typing sub-item is gone: the helpers are typed and `RawResponse` is used.) | 7-5 (retro 7) | security middleware integration spec | done in #149: the four gaps are closed, and the truncation header is covered over HTTP too; `rawGet` moved to `test/helpers/raw-http-client.ts` with a deadline |

### Item 7, itemized (2026-12-21)
The 6-4 PR is #44 and the 7-3 PR is #49. Both have no inline review comments and no reviews; the only comment on each is CodeRabbit's "Review limit reached" notice. The review ran locally and was never posted, so only what each PR body lists under "Notes for operator (from review — non-blocking)" survives: four of the six findings for 7-3 and two of the four for 6-4.

| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 7a | Account delete does not purge `verifications`. | 7-3 (PR #49) | `modules/users/` | closed: duplicate of DEBT-03 #8 |
| 7b | The Enter-key confirm path of the delete-account form has no `isPending` guard; a second submit only yields a harmless 401. | 7-3 (PR #49) | `apps/money-tracker/src/app/[locale]/settings/components/delete-account-section/hooks/use-delete-account.ts`, `DeleteAccountSection.tsx` | done in ARCH-08 (PR D): the delete is sent once, and again only after it failed; test in `packages/features/src/delete-account/ui/DeleteAccountSection.test.tsx` |
| 7c | The cookie clear after account delete matches `better-auth*` names but not the `__Secure-` / `__Host-` prefixed ones. Latent until the app is served over HTTPS (inferred; the better-auth docs were not checked). | 7-3 (PR #49) | `apps/money-tracker/src/actions/delete-account.ts` | done in ARCH-05 (05d): `clearSessionCookies` of `@supertool/adapter-auth` also deletes the prefixed names, with `Secure` and `Path=/` and without `Domain`; checked in a browser over HTTPS |
| 7d | Divergence D-5: account delete is confirmed by typing the email, not by re-entering the password. | 7-3 (PR #49) | delete-account section | closed: accepted by the owner 2026-12-21 — type-to-confirm guards against an accidental click, which is the risk in a local single-operator runtime; password re-entry is reconsidered together with the DEBT-03 trigger (public or multi-instance runtime) (T-68) |
| 7e | Consolidate `IsOnOrAfter` into `IsOrderedDateRange`. | 6-4 (PR #44) | `apps/api/src/` | closed: settled in retro 6; no `IsOnOrAfter` is left in `apps/api/src` |
| 7f | No integration tests for search × category subtree and search × sort. | 6-4 (PR #44) | `apps/api/test/integration/transactions.integration.spec.ts` | done in #149: both combinations are covered in `transactions.integration.spec.ts` |
| 7g | Clear-search UI: the render is tested and e2e covers the empty state; the clear link's target query and the variant choice in `TransactionListServer.tsx` are untested. | 6-4 (PR #44) | `apps/money-tracker/src/app/[locale]/transactions/components/transaction-empty-state/`, `transaction-list-server/` | done in ARCH-08 (PR F): `transactions-list/model/get-empty-state` makes the choice; tests cover the variant and the target of the link |
| 7h | The other four findings (two of 7-3, two of 6-4). | retro 6, retro 7 | — | closed: never recorded; the review ran locally and the PR threads are empty |

## Items from PR reviews (2026-12-22)
Found by the spec writer and the reviewer of story #123 (PR #133), checked by reading `main` at `38fd237` on 2026-12-22; no request was sent. All three were fixed in story #145.

| # | Item | Where | Status |
|---|---|---|---|
| 14 | `PATCH /users/me` accepts `locale: null` and `onboardingCompleted: null`: `@IsOptional()` skips the other validators for `null`, and the repository writes the value to a `NOT NULL` column. The client most likely gets a 500 instead of a 400 `VALIDATION_ERROR`. #133 fixed the same gap for `firstName` with `@ValidateIf`. | `modules/users/dtos/update-user.dto.ts`, `database/schemas/users.ts` | fixed in #145 |
| 15 | A category update accepts `name: null` in the same way, and `name` is `NOT NULL`. `parentId: null` is valid and stays. | `modules/transaction-categories/dtos/update-category.dto.ts`, `transaction-categories.repository.ts` | fixed in #145 |
| 16 | The message of the DTO drift spec still says `@IsOptional is …`, but since #133 the value also covers `@ValidateIf`. On a `@ValidateIf` property it points at the decorator that lets `null` through. Name neither decorator, for example "the validators treat it as optional". | `shared/dtos/dto-openapi-drift.spec.ts` | fixed in #145 |

**Decision: `defaultCurrency: null` is rejected with 400** (owner, 2026-12-22; fixed in #145). A request must not clear the stored currency. The column and the responses stay nullable, because a new user has no currency until onboarding.

## Items from the pilot stories (2026-12-22)
Found by the team lead of stories #138, #143, #145 and #149. All are story candidates.

| # | Item | Where | Status |
|---|---|---|---|
| 17 | The CSV import does not strip the `'` that the export adds to a field that starts like a formula: `parseRowName` only trims, so a category exported as `'=Food` comes back as a new name `'=Food`, not `=Food`. Read from the code on 2026-12-22 (`7262b8a`), not run. Found in story #138. | `modules/transactions/transactions-import.service.ts`, `modules/transactions/export/format-transactions-as-csv.ts` | done in #351: the CSV import takes the `'` of the export away from `Category` and `Subcategory`, by the rule that the export uses (`csv-formula-guard.ts`); the export also guards a name that already starts with `'` before a formula, so `=Food` and `'=Food` stay two names |
| 18 | The trend counts the whole month of a mid-month `dateTo`: the series and the join work on `date_trunc('month', …)`, so transactions after `dateTo` are included. #144 rejects only a mid-month `dateFrom`. Matters only to direct API callers. Read from the code on 2026-12-22 (`7262b8a`), not run. Found in story #143. | `modules/analytics/analytics.repository.ts` | done in #227: the join also stops at `dateTo`, and the month of `dateTo` stays in the answer with the amounts up to that day |
| 19 | Three more optional body fields accept a `null` that the contract does not document: `note` of a transaction (create and update), `parentId` on category create, `reassignTransactionsToCategoryId` on category delete. Read from the code by the team lead, not run: the first two treat `null` as "not sent", the third should answer 422. No 500 and no lost data was found, so it matters only for a consistent contract. Found in story #145. | `modules/transactions/dtos/`, `modules/transaction-categories/dtos/` | done in #296: a `null` in one of these fields answers 400 `VALIDATION_ERROR` and nothing is written; before, `note` and `parentId` took it as "not sent", and the delete answered 204 without linked items and 422 with transactions. A request without the field works as before |
| 20 | No test sees a missing seed data file in the build: `runSeed` reads `dist/database/data` on boot, but the integration specs read `src/`. A wrong `database/data` glob in `nest-cli.json` would break only the container. `build-output.integration.spec.ts` covers the migrations, not the data. Found in story #149. | `test/integration/build-output.integration.spec.ts` | done in #223: `build-output.integration.spec.ts` compares the path and the content hash of every file in `database/data` of the build with `src/` |
| 21 | Sign-up does not check the names on the server: better-auth takes `firstName` and `lastName` of any length and with spaces around them, while `PATCH /users/me` trims them and stops at `NAME_MAX_LENGTH`. The sign-up form checks both since ARCH-08 PR E; a direct call does not. Read from the code on 2026-12-23, not run. | `apps/api/src/auth/auth.ts` (risky path) | done in #352: a hook of better-auth (`databaseHooks.user.create.before`) trims and checks the names of an HTTP sign-up by the rules of `PATCH /users/me`, answers 400 before anything is created, and composes the display name itself; `apps/api/test/integration/sign-up-names.integration.spec.ts` compares the two endpoints |
| 22 | One API integration test exceeded its limit of 5 s once, by 15 ms, while type-check and lint ran next to it: "conserves transactions and children with zero orphans on delete-with-reassignment". It passed in every run since. Found in ARCH-08 PR F. | `apps/api/test/integration/` | register (trigger: it happens again, or once in CI) |
| 23 | `POST /api/v1/auth/update-user` of better-auth takes `name`, `firstName` and `lastName` from a signed-in user without the name rules of sign-up and `PATCH /users/me`. Read from the code on 2026-12-28, not run. Found in story #352. | `apps/api/src/auth/auth.ts` (risky path) | accepted by the owner 2026-12-28: it stays as it is; the runtime is local and the app never calls it (trigger: the runtime becomes public) |

## Acceptance criteria
- Every item is either fixed with a test, or closed with a one-line reason in this card.
