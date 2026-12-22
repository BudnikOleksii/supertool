# packages/adapters/error-reporter — `@supertool/adapter-error-reporter`

The adapter of the `ErrorReporter` port (architecture doc §5) and the only frontend package that uses `console` (T-46, `adapter-boundaries/console`). It depends on `@supertool/core` only; only `@supertool/app-shell` depends on it. Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/adapter-error-reporter --force    # vitest, node environment
pnpm --filter @supertool/adapter-error-reporter type-check
pnpm --filter @supertool/adapter-error-reporter lint
```

## Layout

- `src/create-console-error-reporter.ts`: `createConsoleErrorReporter(): ErrorReporter`. One `report(error, context?)` is one `console.error` call with the error object itself, so its stack and `cause` are printed.

## Facts that are not obvious

- It has to work in every runtime: no Node.js API and no `server-only` marker.
- The context goes to the log as it is. Put identifiers of the operation there, never credentials, cookies or user data.
- No external telemetry (project rule). A second sink is a new adapter, not an option here.
