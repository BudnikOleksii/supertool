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
- `src/composition/get-server-ports.ts`: `getServerPorts` is `createServerPorts` in React `cache()`: one container per request during a server render. Outside a render React does not memoize, so it builds a new container there too.

Which ports exist and how to get them: [docs/ai/knowledge/ports.md](../../docs/ai/knowledge/ports.md).

## Facts that are not obvious

- No app calls this package yet; ARCH-05 `05c` brings the first callers.
- Both files start with `import 'server-only'` (§6): `next build` fails when a client component pulls one in. Vitest resolves the marker to its empty module through the `react-server` condition in `vitest.config.mts`.
- Turbopack transpiles workspace packages by itself, the ones reached through another package included. An app that starts to use this package adds it to its `dependencies`; it does not need an entry for it or for an adapter in `transpilePackages`.
