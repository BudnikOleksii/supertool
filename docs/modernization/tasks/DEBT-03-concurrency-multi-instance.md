---
id: DEBT-03
title: Carried-over debt — concurrency, multi-instance readiness, security posture (API)
workstream: backlog
status: issue
issue: 240
depends_on: []
touches: [apps/api/src/, docker/]
size: M
human_gate: false
---
## Goal
Keep one list of everything that is safe only because supertool is a single-operator, single-instance, local-only runtime. Act on it the day that changes.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- **This card is a register, not a backlog** (T-66): every item is accepted for the local, single-operator, single-instance runtime and reopens on its trigger.
- Two items are cheap and useful even locally and become stories of the team-lead pilot: item 6 (done in #157) and item 10. For item 10, the compose healthcheck already reads the response body, so only the HTTP status was wrong (done in #152). Items 11 and 12, found later, became one more story (#162).
- Same root cause: items 1, 3, 4 and DEBT-02 #3 (check-then-write races); item 2 and DEBT-02 #10 (boot races); item 5 and DEBT-08 row 3 (single-instance cache and rate-limit storage). Item 5 detail: expired cache entries are evicted only on read.

## Items
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 1 | Concurrent delete-with-reassign of two sibling parent categories can form an orphaned cycle (`isDescendantOf` read at READ COMMITTED, no lock). | 2-6 | `modules/transaction-categories/transaction-categories.service.ts` | register (trigger: the runtime becomes public or multi-instance) |
| 2 | Migrate-on-boot takes no advisory lock; a restart after a partial boot or two concurrent boots can race. | 1-7 | `database/run-migrations.ts`, `docker/docker-compose.yml` | register (trigger: the runtime becomes public or multi-instance) |
| 3 | TOCTOU on transaction create: ownership pre-check then insert; a category deleted in between gives a raw 500 instead of a 404. | 2-3 | `modules/transactions/transactions.service.ts` | register (trigger: the runtime becomes public or multi-instance) |
| 4 | `updateScoped` runs UPDATE then a separate SELECT outside a transaction; a concurrent delete yields a misleading 404 after a successful write. | 2-4 | `modules/transactions/transactions.repository.ts` | register (trigger: the runtime becomes public or multi-instance) |
| 5 | Analytics cache: cache-aside TOCTOU (two concurrent misses both compute) and no hard size cap (two-level `Map` bounded only by the 5-minute TTL). `invalidateUser` is also called from the delete-account path. | 6-5, retro 7 action 2 | `modules/analytics/` | register (trigger: the runtime becomes public or multi-instance) |
| 6 | `AUTH_RATE_LIMIT_DISABLED` has no production guard: a stray `true` silently disables brute-force protection. | 1-5 | `auth/auth.ts`, `app/env.schema.ts` | done in #157: `parseEnv` refuses `AUTH_RATE_LIMIT_DISABLED=true` with `NODE_ENV=production`, so the API does not start |
| 7 | `getCurrentPeriod()` reads the server-local timezone while transaction dates are timezone-free, so the default landing month depends on where the server runs near a month edge. | 4-3 | `packages/entities/src/period/model/period.ts` | register (trigger: the runtime becomes public or multi-instance); moved unchanged with the period entity in ARCH-06 (06b). `getMaxPeriod()` (T-115) builds on it, so the last selectable year depends on the same clock |
| 8 | Account delete does not purge `verifications` (no user FK, transient). Extend the purge by `identifier`, or record the exclusion, when email verification or password reset is enabled. | 7-3, retro 7 action 3 | `modules/users/` | register (trigger: email verification or password reset is enabled) |
| 9 | Helmet runs with `contentSecurityPolicy: false` (right for a JSON-only API behind the Next proxy, needed for Swagger in dev). Revisit if the API ever serves HTML. | 7-5, retro 7 action 4 | `apps/api/src/app/` (`configureAppRouting`) | register (trigger: the API serves HTML) |
| 10 | The health endpoint answers HTTP 200 even when the database is down (the body says so). Probes and container healthchecks key on status codes. | 1-2 | `modules/health/` | done in #152: the endpoint answers 503 with the same body when the database is down, and the contract documents it |

## Items from the pilot stories (2026-12-22)
Items 11 and 12 were found by the spec writer of story #152, items 13 to 17 by the workers of stories #157 and #162, items 18 and 19 in story #176, item 20 by the reviewer of #186, and item 21 in story #207.

| # | Item | Where | Status |
|---|---|---|---|
| 11 | The connection pool of better-auth has no `error` listener, unlike the main pool. When Postgres goes away while that pool holds an idle connection, the unhandled `error` event would end the API process, so a probe gets no answer instead of the 503 of #152. | `auth/auth.ts:24`; the pattern is in `database/database.module.ts:24` | done in #162: the crash was reproduced (the process exited with code 1), and both pools now log their errors through one shared listener |
| 12 | The health check drops the cause of a failed ping: neither the answer nor a log line says why the database is down. The answer has to stay without details; a log line would help. | `modules/health/health.service.ts` | done in #162: a failed ping is logged with its cause, and the answer did not change |
| 13 | The request log line holds all request and response headers, so the session cookie of a signed-in user is in the logs. The reviewer of #162 saw one in the output of the API tests. | `app/logger-options.ts` | done in #176: the logger redacts `cookie`, `authorization` and `set-cookie`; `set-cookie` was not in the logs of `main`, because better-auth answers before the request logger runs |
| 14 | The API suite sometimes exits with code 1 while every test passes, because of an unhandled `57P01` error of a pool that is still connected when its container stops ("Known CI flake" in `docs/ai/knowledge/testing.md`). It turned one of four local runs red in the review of #162 and stopped the story. | `apps/api/test/helpers/integration-app.ts`, `seed.integration.spec.ts`; cause, in `pg-pool` 3.14.0: `pool.end()` can resolve before the sockets of its clients are closed, and then the container stops | done in #184: the cause was reproduced, and the test helpers now wait until every connection of a pool is closed before the container stops |
| 15 | The line of a pool error serializes the whole `pg` client, over 4 KB. It includes the cancel key of the connection, which has ended by then, and neither the password nor the connection string. | `database/log-pool-errors.ts` | done in #207: the line is written without the `client` that `pg-pool` attaches, and the error object does not change |
| 16 | A process that starts without `NODE_ENV` counts as `development`, so the refusal of #157 does not cover it. The Docker image sets `production`. | `app/env.schema.ts` | register (trigger: the API runs in production outside the Docker image) |
| 17 | An invalid environment ends the API with a raw stack trace instead of the short message of `bootstrap().catch`, because `auth.ts` calls `parseEnv` at import time. The message is in the trace. | `auth/auth.ts`, `main.ts` | register (readability only; a fix touches a risky path) |
| 18 | A failed database query writes its parameters to the output, because Drizzle puts them into the error message. When the session lookup fails, the line holds the session token without its signature; better-auth refuses such a cookie, so the line alone gives no access. Other queries can write user data the same way. The requirement "The logs hold no session cookie" in `docs/specs/operations/spec.md` is about the headers and does not cover this. | `shared/filters/global-exception.filter.ts`, `auth/auth.ts` (the logger of better-auth) | done in #418: every line of the API goes through the serializers of `app/logger-options.ts`, which write a failed query without its values; better-auth and the texts of a failed start use the same functions, and no logged URL holds the value of `search` |
| 19 | Requests to `/api/v1/auth/*` have no request line: better-auth answers before the request logger runs, so sign-in attempts, failed ones included, leave no trace in the request log. | `app/app.module.ts` | register (trigger: the runtime becomes public) |
| 20 | `endPool` of the API tests counts `remove` events, not clients. A client that was already closing for its idle timeout, or one that errors while it closes, can lower the count for another one, and the helper then resolves a few milliseconds early. | `apps/api/test/helpers/end-pool.ts` | register (trigger: an unhandled `57P01` in the API suite) |
| 21 | The line of an error of the main pool can hold a `req` object, although no request caused the error (`GET /api/v1/health` in the run that was read). Likely cause, not verified: the connection was opened inside that request, and its logging context is still active. It can mislead a reader; the secret headers in it are redacted. | `database/log-pool-errors.ts`, `app/logger-options.ts` | done in #232: the cause is confirmed (the events of a connection run in the async context of the request that opened it), and the listener is now bound to the context of its registration |

## Acceptance criteria
- Every item is either fixed with a test, or closed with a one-line reason in this card.
