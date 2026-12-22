# Health endpoint answers 503 when the database is down

## What and why

`GET /api/v1/health` answers 200 also when the database is unreachable, so a probe that reads only the status code sees a broken API as healthy. It now answers 503 in that case, with the body it has today. The OpenAPI contract documents the second answer and the generated client follows.

This is a behaviour change of the API. The delta is in [`specs/operations/spec.md`](specs/operations/spec.md). `operations` is a new, ninth capability by owner decision (2026-12-22, in the issue). This change adds it to the living docs as T-100, and archiving creates `docs/specs/operations/spec.md` with only the requirements of this story.

## Source

- Story: [issue #152](https://github.com/BudnikOleksii/supertool/issues/152). The behaviours, the scope, the owner decision and the acceptance criteria are there.
- Origin: item 10 of [`DEBT-03`](../../../modernization/tasks/DEBT-03-concurrency-multi-instance.md); pilot story 7 in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md).

## Out of scope

- `apps/api/src/auth/**`, the global exception filter, a separate liveness endpoint, and the healthcheck in `docker/docker-compose.yml`.
- The checks of the configuration at start-up: the capability will cover them, but no requirement is written here.

**Risky path:** the change touches `packages/shared/src/generated/**`, so the PR needs the owner's `approved` label for its current head.

## Story candidates

- The connection pool of better-auth has no `error` listener (`apps/api/src/auth/auth.ts:24`), unlike the main pool (`apps/api/src/database/database.module.ts:24`). From reading the code, when Postgres goes away while that pool holds an idle connection, the unhandled `error` event ends the API process, so the probe gets no answer instead of a 503. Not reproduced. Risky path.
- The health check drops the cause of a failed ping (`apps/api/src/modules/health/health.service.ts:15`): neither the answer nor the health module says why the database is down. The answer has to stay without details, but a log line would help the operator.
