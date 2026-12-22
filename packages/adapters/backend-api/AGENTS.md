# packages/adapters/backend-api — `@supertool/adapter-backend-api`

The adapter of the `BackendApi` port (architecture doc §5) and the only package that talks to the API over HTTP (`adapter-boundaries/backend-sdk`). It holds the generated SDK and its fetch client, and it owns the generator config (T-16). It depends on `@supertool/core` only. Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm generate:client                                                      # from the repo root: builds the API, then regenerates
pnpm turbo run test --filter=@supertool/adapter-backend-api --force       # vitest, node environment, a real local HTTP server
pnpm --filter @supertool/adapter-backend-api type-check
pnpm --filter @supertool/adapter-backend-api lint
```

## Layout

- `openapi-ts.config.ts`: two generator jobs over `apps/api/openapi.json`. Job 1 writes `types.gen.ts` to `packages/shared/core/src/api-contract/`. Job 2 writes the SDK and the fetch client to `src/generated/`.
- `src/create-backend-api.ts`: `createBackendApi({ apiUrl, cookieHeader, errorReporter }): BackendApi`. One client per call; it sends the given `Cookie` header with every request.
- `src/create-<member>-api.ts`: one file per member of the port. A method is one SDK call handed to the reader.
- `src/create-response-reader.ts`: turns an SDK result into data or a thrown `AppError`, and reports the unexpected ones.
- `src/set-cookie-header.ts`: adds the cookies to each request. Cookies that cannot be sent fail the call, never `createBackendApi`, so a page that tolerates a failed read still renders; the `cause` does not hold their value.
- `src/convert-to-api-error.ts`: the error mapping.
- `src/testing/`: the local HTTP server of the tests.

## Errors

| What happened                                                                      | `AppError`                                             | Reported |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------ | -------- |
| 4xx with an API error body and a known code                                        | `statusCode`, `code`, `message`, `details` of the body | no       |
| 5xx with an API error body                                                         | the same                                               | once     |
| An error answer with any other body, or with a code that `ErrorCode` does not have | `UNKNOWN`, the HTTP status, the body as `cause`        | once     |
| A 2xx whose body is not JSON, is empty or holds no object or list                  | `UNKNOWN`, the HTTP status, an `Error` as `cause`      | once     |
| No answer: network failure, or a request that cannot be built                      | `UNKNOWN`, no status, the original error as `cause`    | once     |

The report context is `{ scope: 'backend-api', method, path }`. The path has no query, because a query can hold search text. Never add the cookie header, the query or a request body to it.

## Facts that are not obvious

- **Never edit a generated file.** Three output options make the split work: `module.resolve` points the imports of `./types.gen` at `@supertool/core/src/api-contract/types.gen`, `postProcess` deletes the second `types.gen.ts` that job 2 writes, and `module.extension: null` keeps the imports without `.js` (the generator otherwise reads `NodeNext` from the root `tsconfig.json`).
- `client/` and `core/` under `src/generated/` start with `// @ts-nocheck`: they are copied from hey-api and do not compile with `exactOptionalPropertyTypes`, which every package that imports this source has on. `sdk.gen.ts` and `client.gen.ts` are checked.
- TypeScript comes from the `nest-ts6` catalog, because the generator crashes on TypeScript 7 (T-61). The source also has to compile with TypeScript 7: the consumers check it with that version.
- The client reads every body as JSON (`parseAs: 'json'`), whatever the `Content-Type`. Without it an HTML page with status 200 would count as a successful delete. Only `transactions.export` reads a `Blob`; its `isTruncated` comes from the header `X-Result-Truncated`, which the API sends when the export hits its row limit.
- `HealthApiService` is generated but the port has no `health` member: the frontend does not use it. `src/generated-client.test.ts` tests the client through it.
