# packages/app-shell — `@supertool/app-shell`

The composition roots: the code that builds the port containers (architecture doc §5), and the provider that hands the client ports to the React tree. It is the only package that depends on an adapter, and it imports adapters only in `src/composition/` (`package-boundaries/adapter-isolation`). Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/app-shell --force    # vitest + jsdom
pnpm --filter @supertool/app-shell type-check
pnpm --filter @supertool/app-shell lint
```

## Layout

- `src/composition/create-server-ports.ts`: `createServerPorts(): Promise<ServerPorts>` builds a new container on every call. Server actions and route handlers call it. The only file of this package that imports `next/headers`: it reads the cookies once and gives them to `session` (the store) and to `backendApi` (the header).
- `src/composition/create-error-reporter.ts`: `createErrorReporter()` builds the reporter alone. It reads no environment and has no `server-only` marker, because it may run in every runtime.
- `src/composition/get-server-ports.ts`: `getServerPorts` is `createServerPorts` in React `cache()`: one container per request during a server render. Outside a render React does not memoize, so it builds a new container there too.
- `src/composition/create-client-ports.ts`: `createClientPorts(): ClientPorts`, called by `PortsProvider` only.
- `src/composition/create-proxy-ports.ts`: `createProxyPorts(): ProxyPorts`. `apps/money-tracker/src/proxy.ts` calls it once, at module level.
- `src/providers/PortsProvider.tsx` (`'use client'`): the value of the context that `usePorts()` reads. The root layout of the app mounts it outside `AppShellSection`.
- `src/guards/resolve-read-failure.ts`: `resolveReadFailure(error)`, for the `catch` of a read that is not in a slice yet: `toReadFailure` of `@supertool/lib` with the locale of the request. `NOT_FOUND` is the caller's case to handle before it.
- `src/server-actions/<slice>.ts` (`'use server'`): the only place for that directive (T-40). Each export builds the ports with `createServerPorts()` and hands them to the `api` segment of its slice. Today: `bulk-delete.ts`, `categories-manage.ts`, `delete-account.ts`, `onboarding.ts`, `profile.ts`, `session.ts`, `transaction-delete.ts`, `transaction-form.ts`, `transactions-export.ts`, `transactions-import.ts`.
- `src/i18n/`: the error handling of next-intl, passed to `getRequestConfig` by `apps/money-tracker/src/i18n/request.ts`: `createTranslateErrorHandler(errorReporter)` for `onError`, `getTranslationMessageFallback` for `getMessageFallback`.

Which ports exist and how to get them: [docs/ai/knowledge/ports.md](../../docs/ai/knowledge/ports.md).

## Facts that are not obvious

- The request config runs while `next build` renders pages, where `API_URL` may be missing. Use `createErrorReporter()` there, not `createServerPorts()`.
- `createServerPorts()` asks for the cookies before it reads the environment. While `next build` prerenders, `cookies()` makes Next.js skip the page, so the build needs no `API_URL`; in the other order it would fail.
- `session.clearSessionCookies()` works in a server action or a route handler only: Next.js throws when a render changes a cookie.
- `PortsProvider` builds the client ports when its module loads, so every mount shares them. On the server that is one instance for all requests: a client adapter must not keep data of a user there.
- `create-server-ports.ts` and `get-server-ports.ts` start with `import 'server-only'` (§6, `next-boundaries/server-only-marker`): `next build` fails when a client component pulls one in. Their tests replace the marker with `vi.mock('server-only', () => ({}))`; the `react-server` condition is no option, because next-intl resolves to its server entry under it.
- Turbopack transpiles workspace packages by itself, the ones reached through another package included. An app that starts to use this package adds it to its `dependencies`; it does not need an entry for it or for an adapter in `transpilePackages`.
