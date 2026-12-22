# Design

## 1. What `main` writes

Checked on 2026-12-23 at `cd18b0a`: the built `main.js` (`NODE_ENV=development`) against a Testcontainers Postgres, with everything it wrote to stdout and stderr. The client signed in as the seeded operator, then sent the session cookie, a second distinctive cookie and `Authorization: Bearer <distinctive>`.

| Request | Lines with the values |
|---|---|
| `GET /users/me`, 200 | the request line |
| `GET /users/me` with an invalid session, 401; unknown path, 404; broken JSON, 400 | the request line |
| a request the client aborts | the line `request aborted` |
| `GET /transaction-categories` with its table renamed, 500 | two lines: `Unhandled exception` of the exception filter, and `request errored` |
| `POST /auth/sign-in/email`, 200 | none: there is no request line at all |

The exception filter does not log `req` itself. Its line has it because `nestjs-pino` gives every logger inside a request the child logger that is bound to `req`.

**`set-cookie` does not leak today.** The better-auth handler is mounted with `httpAdapter.use` and answers `/api/v1/auth/*` before the logger middleware, and no other route sets a cookie. The serializer does copy the header, so the leak would start with the first logged route that sets one, or with a change of the middleware order.

With the `redact` option of §2 the same run, once with `NODE_ENV=development` and once with `production`, wrote none of the values. All nine request-bound lines were still there with their other headers, and authentication still worked: pino redacts a copy, not `req.headers`.

## 2. The option

A new `apps/api/src/app/logger-options.ts` exports `buildLoggerOptions(env)`, which returns the `pinoHttp` options: the level as today, and

```ts
redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]']
```

`AppModule` uses it. It is a function of its own so that a unit spec can give the same options to `pino-http` with a stream it can read. The option sits on the root logger, so it holds for every level and every child logger.

- **Censor, not remove.** The line keeps the key with pino's default text `[Redacted]`. It still tells whether the client sent a cookie, which is the first question about an unexpected 401, and the text tells nothing about the value.
- **Array value.** The path of `set-cookie` replaces the whole value, a string or an array, with one text.
- **Rejected: own serializers.** They would copy what `pino-std-serializers` does and have to follow its changes.

The paths match only the keys `req` and `res`. A log call that puts headers under another key is not covered; no code does this today, and `apps/api/AGENTS.md` gets the rule.

## 3. The tests

pino writes to file descriptor 1 directly, so a spec inside Vitest cannot read the output of `AppModule`. Two levels:

- **Unit**, `logger-options.spec.ts`: a small `node:http` server with `pinoHttp(buildLoggerOptions(env), stream)`. This is the only place where `set-cookie` can fail without the option (§1), and it covers each `NODE_ENV`.
- **Integration**, `request-log.integration.spec.ts`: the built process and its real output, as in `database-outage.integration.spec.ts`. The parts that both specs need move to `test/helpers/api-process.ts`. It runs with `NODE_ENV=development`, whose level `debug` lets the most lines through.
