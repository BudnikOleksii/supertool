# API test hardening

## What and why

Several API tests pass when the thing they guard is broken, and some states have no test at all. This change makes those tests fail when they should and adds the missing ones. The only production change is an early return in `TransactionsService.bulkDelete` for an empty id list, so the service no longer relies on the DTO alone.

No behaviour change

The guard cannot be reached over HTTP: `BulkDeleteTransactionsDto` still rejects an empty list with 400, and its spec already covers that. The OpenAPI contract and the generated client stay the same (drift class `no-op`).

## Source

- Story: [issue #149](https://github.com/BudnikOleksii/supertool/issues/149). The behaviours and acceptance criteria are there.
- Origin: items 4, 7f and 8–13 of [`DEBT-04`](../../../modernization/tasks/DEBT-04-api-robustness-tests.md).
- Pilot story 6 in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md), "Pilot backlog".

The technical decisions (a fresh build for the migrations test, the shutdown order, the request deadline, the truncation header) are in [`design.md`](design.md).

## Out of scope

- Every production file of the API except `transactions.service.ts`; DTOs, `apps/api/src/auth/**`, the frontend, `packages/shared/src/generated/**`.
- `nest-cli.json` and `turbo.json`: read or exercised by the new test, not changed.
- The re-selection path of bulk delete (dropped by T-68).

## Story candidates

- The seed data has the gap that item 9 describes for migrations: `runSeed` reads `dist/database/data` on boot (`apps/api/src/database/run-seed.ts`, `resolveSeedDataDir`), but the integration specs read it from `src/`. A wrong `database/data` glob in `apps/api/nest-cli.json` would therefore break only the container. The build test of this change could be extended to cover it.
