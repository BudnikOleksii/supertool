---
id: DEBT-03
title: Carried-over debt — concurrency, multi-instance readiness, security posture (API)
workstream: backlog
status: todo
depends_on: []
touches: [apps/api/src/, docker/]
size: M
human_gate: true
---
## Goal
Keep one list of everything that is safe only because supertool is a single-operator, single-instance, local-only runtime. Act on it the day that changes.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

- Trigger for most items: the deployment model gains concurrency (multi-user or multi-instance). That same change reopens the Redis decision (RP-D7, see DEBT-08).

## Items
| # | Item | Origin | Where |
|---|---|---|---|
| 1 | Concurrent delete-with-reassign of two sibling parent categories can form an orphaned cycle (`isDescendantOf` read at READ COMMITTED, no lock). | 2-6 | `modules/transaction-categories/transaction-categories.service.ts` |
| 2 | Migrate-on-boot takes no advisory lock; a restart after a partial boot or two concurrent boots can race. | 1-7 | `database/run-migrations.ts`, `docker/docker-compose.yml` |
| 3 | TOCTOU on transaction create: ownership pre-check then insert; a category deleted in between gives a raw 500 instead of a 404. | 2-3 | `modules/transactions/transactions.service.ts` |
| 4 | `updateScoped` runs UPDATE then a separate SELECT outside a transaction; a concurrent delete yields a misleading 404 after a successful write. | 2-4 | `modules/transactions/transactions.repository.ts` |
| 5 | Analytics cache: cache-aside TOCTOU (two concurrent misses both compute) and no hard size cap (two-level `Map` bounded only by the 5-minute TTL). `invalidateUser` is also called from the delete-account path. | 6-5, retro 7 action 2 | `modules/analytics/` |
| 6 | `AUTH_RATE_LIMIT_DISABLED` has no production guard: a stray `true` silently disables brute-force protection. | 1-5 | `auth/auth.ts`, `app/env.schema.ts` |
| 7 | `getCurrentPeriod()` reads the server-local timezone while transaction dates are timezone-free, so the default landing month depends on where the server runs near a month edge. | 4-3 | `apps/money-tracker/src/utils/period.ts` |
| 8 | Account delete does not purge `verifications` (no user FK, transient). Extend the purge by `identifier`, or record the exclusion, when email verification or password reset is enabled. | 7-3, retro 7 action 3 | `modules/users/` |
| 9 | Helmet runs with `contentSecurityPolicy: false` (right for a JSON-only API behind the Next proxy, needed for Swagger in dev). Revisit if the API ever serves HTML. | 7-5, retro 7 action 4 | `apps/api/src/app/` (`configureAppRouting`) |
| 10 | The health endpoint answers HTTP 200 even when the database is down (the body says so). Probes and container healthchecks key on status codes. | 1-2 | `modules/health/` |

## Acceptance criteria
- Every item is either fixed with a test, or closed with a one-line reason in this card.
