# Ports

A port is an interface in `packages/shared/core/src/ports/`; one adapter package under `packages/adapters/` implements it; `packages/app-shell/src/composition/` builds the containers. The design and the ports still to come are in `docs/architecture/target-architecture.md` §5; this page lists only what exists.

## Ports that exist

| Port | Adapter | How to get it | No longer allowed directly |
|---|---|---|---|
| `EnvConfig` (`{ apiUrl }`) | `@supertool/adapter-env`, `createEnvConfig()` | `(await getServerPorts()).env` in a server render, `(await createServerPorts()).env` in a server action or a route handler | `process.env` outside `packages/adapters/env` and root-level `*.config.ts` files (`adapter-boundaries/process-env`, T-48) |
| `ErrorReporter` (`report(error, context?)`) | `@supertool/adapter-error-reporter`, `createConsoleErrorReporter()` | `errorReporter` of the server containers; `createErrorReporter()` in code that also runs during `next build` | `console` outside `packages/adapters/error-reporter` and scripts (`adapter-boundaries/console`, T-46) |
| `AuthGateway` (`signIn`, `signUp`, `changePassword`, `signOut`) | `@supertool/adapter-auth`, `createAuthGateway({ errorReporter })` | `usePorts().auth` in the smallest client component that needs it | `better-auth` outside `packages/adapters/auth` and `apps/api` (`adapter-boundaries/auth-sdk`) |
| `ServerSession` (`clearSessionCookies()`) | `@supertool/adapter-auth`, `createServerSession({ cookieStore })` | `(await createServerPorts()).session` in a server action or a route handler | The name or the prefix of an auth cookie outside `packages/adapters/auth` (review) |
| `checkHasSessionCookie(request)` | `@supertool/adapter-auth`, `checkHasSessionCookie` | `createProxyPorts()` in `proxy.ts` | `better-auth/cookies` outside `packages/adapters/auth` (`adapter-boundaries/auth-sdk`) |

`AuthGateway` returns `{ ok: true }` or `{ ok: false, code }`; a wrong password is an answer, not an exception. A request that got no answer is reported by the adapter and has the code `UNKNOWN`, for which the forms show their generic message. `signOut` never rejects.

Known exception: `packages/next-shared/src/client/create-server-api-client.ts` still reads `process.env.API_URL` under a limit of 1. ARCH-05 `05c` deletes it together with its callers.

## Containers

| Container | Import | Use it in |
|---|---|---|
| `getServerPorts()` | `@supertool/app-shell/src/composition/get-server-ports` | server components: one container per request |
| `createServerPorts()` | `@supertool/app-shell/src/composition/create-server-ports` | server actions and route handlers: a new container per call |
| `PortsProvider`, read with `usePorts()` | `@supertool/app-shell/src/providers/PortsProvider`, `@supertool/lib/src/ports-context/ports-context` | client components; the root layout mounts the provider once |
| `createProxyPorts()` | `@supertool/app-shell/src/composition/create-proxy-ports` | `proxy.ts`, once at module level |
| `createErrorReporter()` | `@supertool/app-shell/src/composition/create-error-reporter` | `apps/money-tracker/src/i18n/request.ts`: it renders during `next build`, where the environment may be empty |

The first two return a promise of `ServerPorts` and reject when the environment is broken. `usePorts()` returns `ClientPorts` and throws without the provider; `createProxyPorts()` returns `ProxyPorts`. `createErrorReporter()` returns the reporter alone. The last three never read the environment. The container types are in `@supertool/core/src/ports/registry`. Only a composition root imports an adapter; everything else takes the port as a parameter (T-40).

## Add a port

1. Adding a port is an architecture change: it needs its row in §5 of the architecture document first.
2. Write the interface in `packages/shared/core/src/ports/` and add the member to its registry type. A member is added together with its adapter, never before.
3. Create the adapter package `packages/adapters/<name>` (`@supertool/adapter-<name>`), which depends on `@supertool/core`, its vendor and zod only. `packages/adapters/env` is the example; `packages/adapters/auth` is the one for a vendor used in more than one runtime.
4. Build the adapter in the composition root and add the adapter to the `dependencies` of `packages/app-shell`.
5. Switch every consumer in the same PR, lower the limits (`pnpm lint:arch:lower-limits`) and add a row to the table above.
