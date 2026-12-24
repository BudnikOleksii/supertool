# Design

## 1. The cause, reproduced

Tried on 2026-12-23 with a throwaway script against `postgres:16.16-alpine` in Testcontainers, `pg` 8.23.1 and `pg-pool` 3.14.0.

In `pg-pool`, `end()` calls `_pulseQueue`, which calls `_remove` for every idle client and then the end callback in the same step. `_remove` drops the client from the list at once, but emits `remove` only when `client.end` has called back, which is when the socket is closed.

| Experiment | Result |
|---|---|
| Five idle clients, `await pool.end()`, six runs | 0 of 5 clients were closed when `end()` resolved; the last one closed 2 to 6 ms later |
| Ten idle clients, `await pool.end()`, then `container.stop()`, no delay added | no error in two runs: the window is short, which is why the failure is rare |
| `client.end` of two clients delayed by 1 s, `await pool.end()`, `container.stop()` | the pool emitted `57P01` twice |
| The Terminate message of two clients held for 1 s in a TCP proxy, same steps | the pool emitted `57P01` twice, although the clients were already ending |
| Both delayed cases, but waiting for one `remove` event per client before the stop | no error |
| An idle connection ended with `pg_terminate_backend`, pool without an `error` listener | uncaught `57P01` from `ProcessInterrupts`, the error of the flake |

This proves that the race exists and gives the reported error. It does not prove which pool failed in the run named in the story.

## 2. Wait for `remove`, do not listen for `error`

A new helper `endPool(pool)` in `apps/api/test/helpers/end-pool.ts`:

1. reads `pool.totalCount` and counts `remove` events from then on, before it calls `pool.end()`;
2. awaits `pool.end()`; if that rejects, it rejects with the same error and does not wait;
3. waits until it has seen one `remove` per counted client; with no clients it resolves at once;
4. after `POOL_CLOSE_TIMEOUT_MS` (5 s, below the 10 s hook timeout of Vitest) it rejects with an error that says how many connections are still open;
5. removes its listener and its timer in every case.

It never adds an `error` listener, so a database error is as loud during the teardown as in a test (behaviour 2). `stopIntegrationApp` already settles every pool, then stops the container and rethrows the first error, so a timeout in step 4 is reported and leaves no container.

Rejected:

- **Polling `pg_stat_activity`.** It would see every pool, but needs one more connection with the right credentials (`database-outage` changes the password) and a running container (`health` stops its own in a test).
- **An `error` listener that accepts `57P01` during the teardown.** The story allows it only if needed, and it is not.

## 3. Which pools are covered

- Pools passed as `poolList`, which includes `authDatabasePool` in the specs that load `auth.ts` without the app.
- Pools a spec or a helper opens and ends in one function: `runMigrations` in `postgres-container.ts`, `setDatabasePassword` in `database-outage`, `getPublicTableNameList` in `migrate-on-boot`. The last one has the shortest way to the race: its `end()` is the last call before the container stops.
- Not covered, on purpose: the main and the auth pool of a booted app, which `app.close()` ends. Both have the `error` listener of `logPoolErrors`, so a late `57P01` is a log line and not an unhandled error.
- Not covered, because a test has no reference to them: the pools inside `src/database/run-migrations.ts` and `run-seed.ts`. Every spec that calls them runs at least one query on another connection before the container stops, which takes longer than the close. If the flake ever returns, look here first.

Known limit: a client that `pg-pool` is dropping for its 10 s idle timeout at the moment of the teardown is no longer in `totalCount`. The window is the few milliseconds of one socket close.

## 4. How the test forces the race

On the `connect` event of the pool, the spec replaces `client.end` by one that calls the original after 1 s. This keeps the sockets open for longer than `main` waits, so the result does not depend on timing, and it uses only the public API of `pg`. The proxy of §1 gives the same result with much more code.

The spec adds its own `error` listener that records the errors. Without it, the run on `main` would end with the unhandled error instead of a failed assertion.
