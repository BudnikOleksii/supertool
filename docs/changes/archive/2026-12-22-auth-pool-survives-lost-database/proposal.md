# The better-auth pool survives a lost database

## What and why

The connection pool of better-auth has no `error` listener, so the API process exits when Postgres ends an idle connection of that pool, and a probe gets no answer instead of the 503 of #152. The pool gets the same listener as the main pool, and a failed health ping is logged with its cause.

The crash is real: it was reproduced on the code of `main` (`75eafbc`). How, and what the process did, is in [`design.md`](design.md) §1.

The delta is in [`specs/operations/spec.md`](specs/operations/spec.md). The OpenAPI contract and the generated client do not change (drift class `no-op`).

## Source

- Story: [issue #162](https://github.com/BudnikOleksii/supertool/issues/162). The behaviours, the scope and the acceptance criteria are there.
- Origin: items 11 and 12 of [`DEBT-03`](../../../modernization/tasks/DEBT-03-concurrency-multi-instance.md).

## Out of scope

- The options of better-auth, the sizes and timeouts of both pools, and one pool for both.
- The short-lived pools of `run-migrations.ts` and `run-seed.ts`.
- A rate limiter for the log line of a failed ping (`design.md` §4).

**Risky path:** the change touches `apps/api/src/auth/**`, so the PR needs the owner's `approved` label for its current head.

## Story candidates

- The pool error line holds the whole `pg` client, because `pg-pool` sets `err.client` and the pino error serializer copies it (`apps/api/src/database/database.module.ts:25`). The line is over 4 KB and includes `secretKey`, the cancel key of the ended backend connection. It holds neither the password nor the connection string, so behaviour 4 is met. Logging the error without `client` would make the line readable.
- The request logger has no `redact` option (`apps/api/src/app/app.module.ts:28`), and its default serializer writes every request header. From reading the code, the session cookie of a signed-in user therefore reaches the logs; the log lines seen in the reproduction hold the full `headers` object, but no request with a cookie was sent.
