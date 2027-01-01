# packages/shared/core — `@supertool/core`

The bottom layer (architecture doc §1, §9): the error model, the port interfaces and pure primitives. It imports nothing: no workspace package, no dependency, no React, no Next.js. `apps/api` uses it too (T-44).

## Commands

```bash
pnpm turbo run test --filter=@supertool/core --force
pnpm --filter @supertool/core type-check
pnpm --filter @supertool/core lint
pnpm --filter @supertool/core build                      # tsc to dist
```

## Layout

```
src/api-contract/types.gen.ts        import type from @supertool/core/src/api-contract/types.gen
src/app-error/<file>.ts              import @supertool/core/src/app-error/<file>
src/ports/<file>.ts                  import type from @supertool/core/src/ports/<file>
src/primitives/<topic>/<file>.ts     import @supertool/core/src/primitives/<topic>/<file>
```

- `api-contract/`: the types of the API contract, generated from `apps/api/openapi.json` (T-16). Never edit it: run `pnpm generate:client` from the repo root. The generator config is in `packages/adapters/backend-api`. The formatter, the linter and the architecture contour ignore the directory.
- `app-error/`: `AppError` with `code`, `message`, `statusCode?`, `details?`, `cause?` (T-54), `UNKNOWN_ERROR_CODE`, `convertToAppError`, `parseRefusalReason` (the `details.reason` of an `AppError`, when it is in the list of the caller), the API's `ErrorCode` list and `HTTP_STATUS_CODE`.
- `ports/`: interfaces only, one file per port (`auth-gateway`: `AuthGateway`, `backend-api`: `BackendApi`, typed with `api-contract` types only, `env-config`: `EnvConfig`, `error-reporter`: `ErrorReporter`, `server-session`: `ServerSession`), and `registry`: `ServerPorts`, `ClientPorts` and `ProxyPorts`, one container type per runtime. How to get a port: [docs/ai/knowledge/ports.md](../../../docs/ai/knowledge/ports.md).
- `primitives/`: `money` (amounts are strings), `calories` (the calories of a diary entry and of a recipe, calculated with integers; the API stores what the form showed), `date` (`YYYY-MM-DD` strings; `calendar-date` holds the pattern and the checks the API validates with, T-111), `full-name`, `http-header` (a header that the API writes and an adapter reads; it is here and not in `config`, because an adapter imports `core` only), `search-params`, `with-cache`, `utility-types`.

A test sits next to its unit as `<file>.test.ts`.

## Facts that are not obvious

- **Dual package.** The `exports` map gives source types and built JavaScript for the same import path (T-110). A type-check needs no build; everything that runs code needs `dist`, which turbo builds first (`^build`). After an edit under a running `pnpm dev`, build this package again.
- **`instanceof AppError` in the tests of another package.** Vitest transforms the entry file of this CommonJS build, but the `require` inside it goes to Node, so a function here that checks `instanceof AppError` sees another class than the test. `packages/features/vitest.config.mts` lists the build in `server.deps.external`, which gives one class; a package whose tests need such a function does the same.
- The build is CommonJS and relative imports have no extension. `apps/api` type-checks the source with TypeScript 6 and the frontend with TypeScript 7, so it has to be valid for both.
- `docker/api.Dockerfile` copies `dist` into the runtime image. Storybook reads the source through an alias in `apps/storybook/.storybook/main.ts`.
- `ErrorCode` is part of the API contract: a changed value changes the OpenAPI document and the generated client.
