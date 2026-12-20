---
id: DEBT-04
title: Carried-over debt — API robustness and test hardening
workstream: backlog
status: todo
depends_on: []
touches: [apps/api/src/modules/, apps/api/test/]
size: M
human_gate: true
---
## Goal
Close the small robustness gaps in API modules and make the tests that guard them fail when they should.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

## Items — API behaviour
| # | Item | Origin | Where |
|---|---|---|---|
| 1 | The breakdown CTE (`category_roots`) drops any category whose ancestor chain does not reach a user-owned root, while the summary query still counts it, so breakdown and summary could diverge. Unreachable through the app today (write-time guards). Tolerate unrooted categories or add a reconciliation assertion. | 3-2 | `modules/analytics/analytics.repository.ts` |
| 2 | Trend SQL uses `date_trunc('month', dateFrom)` as the series start, so a mid-month `dateFrom` pulls transactions from before the requested start. Safe only because the frontend sends first-of-month. Document or enforce. | 3-3 | `modules/analytics/analytics.repository.ts` |
| 3 | `firstName` / `lastName` are not trimmed server-side: a direct PATCH with whitespace composes an empty or double-spaced `name`. A cleared last name is stored as `''` while sign-up and the backfill store `NULL`. | 7-1, retro 7 action 7 | `modules/users/dtos/` |
| 4 | `bulkDelete` service has no own empty-`idList` guard. Do it together with the re-selection decision in DEBT-05 item 19. | 6-2, retro 6 action 3 | `modules/transactions/` |
| 5 | CSV export formula-injection guard is first-character only: leading whitespace (` =CMD`) is not neutralized. The guard is also applied to `Amount`, where it can never trigger. | 6-3 (retro 6) | `modules/transactions/` export |
| 6 | Migration `0007` backfill SQL splits odd-whitespace names differently from `splitFullName`. One-time DDL, already applied: record only, no action unless names look wrong. | 7-1 (retro 7) | `database/migrations/` |
| 7 | Six non-blocking findings of the 7-3 (delete account) review and four of the 6-4 (search) review were approved but never itemized in the story records. They live only in the review threads of PR #49 and the 6-4 PR. Read them and add the still-valid ones here. | retro 6, retro 7 | GitHub PR threads |

## Items — tests
| # | Item | Origin | Where |
|---|---|---|---|
| 8 | No Testcontainers coverage for the two trend empty states (null `defaultCurrency`; all-zero window with a real currency). | 3-3 | `apps/api/test/integration/` |
| 9 | The migrate-on-boot test resolves migrations from `src/`, not the `dist/database/migrations` path the container boots from. A broken `nest-cli.json` assets glob would pass every test. Assert that `dist` holds the SQL and `meta/_journal.json`. | 1-7 | `test/integration/migrate-on-boot.integration.spec.ts`, `nest-cli.json` |
| 10 | The second-user isolation assertion queries with `HIGH_LIMIT = 1000`; if the window ever exceeds 1000 rows the test can pass by truncation. Assert on a count or a narrow window. | 2-2 | `test/integration/transactions.integration.spec.ts` |
| 11 | `stopIntegrationApp` uses `Promise.all` on `pool.end()` before `container.stop()`; one rejection leaks the container. Use `allSettled` or `try/finally`. | 7-1, retro 7 action 7 | `test/helpers/integration-app.ts` |
| 12 | Bulk-delete test placement gaps: the 100-id cap is asserted at DTO/action level, not in the integration layer; by-category partial-failure re-selection is not exercised end to end. | 6-2 (retro 6) | API + frontend tests |
| 13 | Security-middleware tests: negative compression tests assert only the missing `content-encoding` header (also assert the body is uncompressed valid JSON); no HTTP-level test that the export `Content-Disposition` / truncation header survives gzip; the HSTS check `toContain('max-age=')` passes for `max-age=0`; `rawGet` has no timeout; implicit `any` for `container` / `pool` / `app`, and the declared `RawResponse` type is unused. | 7-5 (retro 7) | security middleware integration spec |

## Acceptance criteria
- Every item is either fixed with a test, or closed with a one-line reason in this card.
