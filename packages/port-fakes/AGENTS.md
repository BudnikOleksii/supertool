# packages/port-fakes — `@supertool/port-fakes`

Typed fakes of every port of `@supertool/core`, and the test helpers `prepareDeferred` and `ErrorCatcher` and the test data of a recipe, for tests and stories only (T-52). Of the workspace it depends on `@supertool/core` only, and React is its only library (a peer dependency, for `ErrorCatcher`). Its users list it in `devDependencies`: the layer packages in their test files, Storybook in its stories (`package-boundaries/layer-direction`, `package-boundaries/declared-dependencies`). Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/port-fakes --force    # vitest, node environment
pnpm --filter @supertool/port-fakes type-check
pnpm --filter @supertool/port-fakes lint
```

## Layout

- `src/create-fake-server-ports.ts`: `createFakeServerPorts({ backendApi, env, errorReporter, session })`. For `backendApi` it takes the methods to replace, by tag.
- `src/create-fake-client-ports.ts`: `createFakeClientPorts({ auth, errorReporter })`, the value for `PortsContext`.
- `src/create-fake-proxy-ports.ts`: `createFakeProxyPorts({ checkHasSessionCookie })`.
- `src/create-fake-backend-api.ts`, `src/create-fake-auth-gateway.ts`: the fakes of the single ports.
- `src/prepare-deferred.ts`: `prepareDeferred<T>()` returns `{ promise, resolve }`, for a request that a test keeps pending until it calls `resolve(value)`.
- `src/build-recipe-ingredient.ts` and `src/unknown-recipe-calories.ts`: an ingredient without a dish, and the fields of a recipe whose calories are not known, for the recipes of tests and stories.
- `src/build-dish.ts`: an ordinary dish, for the lists of dishes in tests and stories.
- `src/ErrorCatcher.tsx`: `ErrorCatcher`, an error boundary that shows the `digest` of the error it caught, or `no digest`, for a test of what a component lets through (a redirect, a defect).

## Facts that are not obvious

- A `BackendApi` method without an answer rejects with an `Error` that names it. It is not an `AppError`, so an action or a reader lets it through and the test fails.
- The other ports have a harmless default: auth requests succeed, `report` and `clearSessionCookies` do nothing, the proxy sees a session cookie.
- The fakes and the helpers do not import vitest, because Storybook runs them in a browser. A test that checks calls passes its own `vi.fn<BackendApi['users']['me']>()`.
- A new port, or a new method of a port, gets its fake in the same PR; the type check fails without it.
