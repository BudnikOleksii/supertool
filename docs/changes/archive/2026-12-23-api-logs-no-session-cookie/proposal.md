# The API logs hold no session cookie and no authorization header

## What and why

The request logger writes every request and response header, so a log line of a signed-in user holds a session cookie that works until the session ends. The logger gets the `redact` option of pino for `cookie`, `authorization` and `set-cookie`; the rest of the line does not change.

The leak of `cookie` and `authorization` is confirmed on `main` (`cd18b0a`). `set-cookie` was not found in the logs of `main`; it is redacted as well, because one logged route that sets a cookie would be enough. How this was checked is in [`design.md`](design.md) §1.

The delta is in [`specs/operations/spec.md`](specs/operations/spec.md). The OpenAPI contract and the generated client do not change (drift class `no-op`).

## Source

- Story: [issue #176](https://github.com/BudnikOleksii/supertool/issues/176).
- Origin: item 13 of [`DEBT-03`](../../../modernization/tasks/DEBT-03-concurrency-multi-instance.md).

## Out of scope

- Everything the story lists as out.
- The logger of better-auth and `apps/api/src/auth/**` (see the first candidate below).

## Story candidates

- **A failed database query writes its parameters to the output.** Drizzle puts them into the error message. When the session lookup fails, the exception filter (`apps/api/src/shared/filters/global-exception.filter.ts:67`) and the own logger of better-auth (default console logger, `apps/api/src/auth/auth.ts:32`) both write the session token. This is the cookie without its signature, and better-auth refuses a cookie without a valid signature, so the line alone does not give access. Seen on `main` with the `sessions` table renamed. Other queries write their parameters the same way, so user data can get into the logs.
- **Requests to `/api/v1/auth/*` have no request line.** The better-auth handler answers before the request logger runs (`apps/api/src/app/app.module.ts:33`), so sign-in attempts, failed ones included, leave no trace in the request log. Seen on `main`.
