# Design

## Log an object that inherits from the error and hides `client`

`pg-pool` sets `err.client` as an ordinary property, and the error serializer of `pino` copies every enumerable property (`for … in`), so the client gets into the line. When the error has a `client`, the listener logs this instead of the error:

```ts
Object.create(err, { client: { value: undefined } })
```

The new `client` is not enumerable and hides the inherited one, so `for … in` skips it. The type, the message, the stack, `code` and every other field are read through the prototype. The original error is not touched. An error without a `client` is passed on as it is.

Tried on 2026-12-23 with a throwaway script (Node 26.15.1, `pino` 10.4.0, `nestjs-pino` 5.3.2, `pg` 8.23.1), a `DatabaseError` and a client that never connected:

| Logged as `err` | Line | `err.type` |
|---|---|---|
| the error without a client | 662 characters | `DatabaseError` |
| the error with a client, as on `main` | 3106 characters | `DatabaseError` |
| the error with a client, through `Object.create` | 662 characters, the same fields as the first row | `DatabaseError` |

These are not the numbers for the PR body: a connected client is larger (task 2.2).

## Rejected

- `delete err.client`: other listeners get the same object (story, "Notes for the spec").
- Serialize first with `pino.stdSerializers.err`, then drop `client`: the logger serializes the result again, and `err.type` becomes `Object` (tried).
- A spread, `{ ...err }`: message and stack are not enumerable, so they are lost.
- `redact` with `err.client` in `logger-options.ts`: a filter for every line of the API, for a field that only this listener meets.
