# packages/app-shell — `@supertool/app-shell`

The composition roots: the code that builds the port containers (architecture doc §5). It is the only package that depends on an adapter, and it imports adapters only in `src/composition/` (`package-boundaries/adapter-isolation`). Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/app-shell --force    # vitest, node environment
pnpm --filter @supertool/app-shell type-check
pnpm --filter @supertool/app-shell lint
```

## Layout

- `src/composition/create-server-ports.ts`: `createServerPorts(): ServerPorts` builds a new container on every call. Server actions and route handlers call it.
- `src/composition/create-error-reporter.ts`: `createErrorReporter()` builds the reporter alone. It reads no environment and has no `server-only` marker, because it may run in every runtime.
- `src/composition/get-server-ports.ts`: `getServerPorts` is `createServerPorts` in React `cache()`: one container per request during a server render. Outside a render React does not memoize, so it builds a new container there too.
- `src/i18n/`: the error handling of next-intl, passed to `getRequestConfig` by `apps/money-tracker/src/i18n/request.ts`: `createTranslateErrorHandler(errorReporter)` for `onError`, `getTranslationMessageFallback` for `getMessageFallback`.

Which ports exist and how to get them: [docs/ai/knowledge/ports.md](../../docs/ai/knowledge/ports.md).

## Facts that are not obvious

- The request config runs while `next build` renders pages, where `API_URL` may be missing. Use `createErrorReporter()` there, not `createServerPorts()`.
- No app calls the server containers yet; ARCH-05 `05c` brings the first callers.
- `create-server-ports.ts` and `get-server-ports.ts` start with `import 'server-only'` (§6, `next-boundaries/server-only-marker`): `next build` fails when a client component pulls one in. Their tests replace the marker with `vi.mock('server-only', () => ({}))`; the `react-server` condition is no option, because next-intl resolves to its server entry under it.
- Turbopack transpiles workspace packages by itself, the ones reached through another package included. An app that starts to use this package adds it to its `dependencies`; it does not need an entry for it or for an adapter in `transpilePackages`.
