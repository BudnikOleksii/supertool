# Design

## Cause

`PinoLogger` of `nestjs-pino` takes its logger from an `AsyncLocalStorage`: inside a request that is the logger of the request, which adds `req`; outside, it is the root logger. Node runs the callbacks of a socket in the async context that was active when the socket was opened. When a request makes the pool open a connection, every later event of that connection, the pool error included, runs in the context of that request, also long after its answer.

## Bind the listener to the context in which it is registered

`logPoolErrors` wraps its listener in `AsyncResource.bind` (`node:async_hooks`), the way the Node documentation gives for a listener of an `EventEmitter`. The listener then runs in the context of its registration. Both callers register while the application starts, outside any request, so the logger is the root logger. Nothing else changes for the logger or the pool.

Tried on 2026-12-24 with a throwaway script (Node 26.15.1, `nestjs-pino` 5.3.2, `pg` 8.23.1): a server that speaks enough of the Postgres protocol accepts a connection opened inside `PinoLogger.runInContext` with the bindings `req` and `extra`, and ends it with `57P01` after that context is over.

| Listener | Keys of the line |
|---|---|
| as on `main` | `level,time,pid,hostname,req,extra,context,err,pool,msg` |
| with `AsyncResource.bind` | `level,time,pid,hostname,context,err,pool,msg` |

`msg` comes from pino, not from a request: the Nest `Logger` puts 'PostgreSQL pool error' into `context`, and pino sets `msg` to `err.message` when a logged object has an `err` and no message. It is part of the line today and stays.

The story still asks for a reproduction with a real Postgres and a real request (`tasks.md`, 1.1).

`logPoolErrors` serves both pools, so the better-auth pool gets the fix too, without a change in `apps/api/src/auth/**`.

## Rejected

- `PinoLogger.runInContext` or `PinoLogger.root` in the listener: `logPoolErrors` gets a `Logger`, so its signature and the better-auth caller would have to change.
- Open the connections outside the request context: it changes how the pool is used, for one log line.
- Drop `req` in `logger-options.ts`: the request lines need it.
