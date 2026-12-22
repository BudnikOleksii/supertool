# Design

## 1. The crash on `main`

Reproduced on 2026-12-22 at `75eafbc`: the built API (`node dist/main.js`, `NODE_ENV=production`) against `postgres:16.16-alpine`.

1. Sign in as the seeded operator (opens a connection of the better-auth pool) and call `GET /api/v1/health` (opens one of the main pool). `pg_stat_activity` shows two connections to the database.
2. End both from another database: `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'test'`.

Result: the process exits with code 1. Its stderr says `Unhandled 'error' event` and `terminating connection due to administrator command` (`57P01`), and the next health request gets `ECONNREFUSED`. Control: without the sign-in only the main pool holds a connection, and the same step leaves the process up with one logged error.

With a listener on the better-auth pool in the built output, the process stayed up, logged one error per pool, answered 503 while the database refused connections, and answered 200 and signed in again afterwards. So the listener is enough; nothing else has to change for behaviours 1 and 2.

Both connections must be open when they are ended: `pg` closes an idle one after 10 seconds.

## 2. One listener, attached where the logger exists

- `apps/api/src/database/log-pool-errors.ts` (new) exports one function that takes the pool, a name (`'main'` or `'auth'`) and the `Logger` of `nestjs-pino`, and attaches the listener. It keeps the call that `database.module.ts` has today and adds the name: `logger.error({ err, pool: name }, 'PostgreSQL pool error')`. Without the name the two pools write the same line.
- `createPool` in `database.module.ts` calls it for the main pool.
- `AuthDatabaseLifecycle` already owns the end of the better-auth pool. It gets the logger with `@Inject(Logger)` and calls the function in `onModuleInit`. `auth.ts` does not change.

`nestjs-pino` writes the second argument of `logger.error` to the field `context`, not `msg`; `msg` is the message of the error. Tests look for the text in `context`.

Rejected: a `pino()` instance at module level in `auth.ts`. It would be in place from the first moment, but it is a second logger with its own configuration, built on every import of `auth.ts`.

## 3. When the listener is in place

Nest runs `onModuleInit` before the HTTP server listens, so the listener is there before any request can use the pool.

One connection can be older. On the first boot with an empty database, `prepareDatabase` creates the operator through `auth.api.signUpEmail` before Nest exists. The listener is on the pool, not on a connection, so it covers this one too once it is attached. Between that sign-up and `onModuleInit` a lost database still ends the process. This is accepted: the API is not serving yet, and a database lost during migrations or seeding ends the start with exit code 1 anyway.

## 4. The log line of a failed ping

`HealthService` logs `logger.error({ err }, 'Database ping failed')` in the `catch` and returns the same report as today.

- **Cause.** Drizzle wraps the error of `pg`; the pino serializer joins the messages and stacks of the causes, so the line names the cause (checked for a refused connection, an unknown host and a wrong password). When a host name resolves to several addresses, the cause has an empty message and `ECONNREFUSED` is only in `err.stack`.
- **Secrets.** In those cases the line held neither the password nor the connection string. Log only the error, never the pool, its options or the environment.
- **Repetition.** The Docker probe runs every 5 seconds, so an outage writes one such line per probe, 12 a minute. This is acceptable: the runtime is local, the request logger already writes a line per probe, and the repeated line shows how long the outage lasted and whether its cause changed. No limiter.

## 5. The integration test runs the built process

"The process stays up" and "no log line holds a secret" are properties of the process and its output. Inside Vitest the crash would be an unhandled error of the test worker, and pino writes past `process.stdout.write`. So the spec builds the API as `build-output.integration.spec.ts` does, starts `main.js` as a child process against a Testcontainers Postgres, and reads its stdout and stderr.

- **Outage.** `ALTER DATABASE test ALLOW_CONNECTIONS false`, then `pg_terminate_backend`; `… true` brings it back. Only rows of `pg_stat_activity` with `datname = 'test'` and `backend_type = 'client backend'` are ended and counted, so an autovacuum worker cannot change the number. The commands go through an admin pool connected to the database `postgres`. Restarting the container is not used: Docker may give it another host port. A stopped container is already covered by `health.integration.spec.ts`.
- **Password.** The container's password is `test`, which is also the user and the database name, so searching the output for it proves nothing. The spec sets a distinctive one with `ALTER ROLE test PASSWORD …` and puts it into the URL of the child process. The change goes over a short-lived connection, and the admin pool is created after it with the new password. An admin pool opened earlier would break: `pg` drops an idle connection after 10 seconds, the build takes longer, and the reconnect with the old password fails. The operator's password is distinctive too, because the spec signs in with it.
- **Wait before the health call.** `pg_terminate_backend` returns before the client has seen the disconnect. A ping sent at once can pick up the dying connection and fail with `terminating connection due to administrator command`; the pool then emits no `error` for it. So the spec sends no request until the log holds one pool error per ended connection. `pg-pool` removes a connection from the pool before it emits `error`, so the next ping must open a new connection and gets `not currently accepting connections`.
