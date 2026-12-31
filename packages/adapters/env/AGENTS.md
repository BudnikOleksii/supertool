# packages/adapters/env — `@supertool/adapter-env`

The adapter of the `EnvConfig` port (architecture doc §5) and the only package that reads `process.env` (T-48). It depends on `@supertool/core` and zod only; only `@supertool/app-shell` depends on it. Source package: no build, no `exports` map, no barrel file.

## Commands

```bash
pnpm turbo run test --filter=@supertool/adapter-env --force    # vitest, node environment
pnpm --filter @supertool/adapter-env type-check
pnpm --filter @supertool/adapter-env lint
```

## Layout

- `src/create-env-config.ts`: `createEnvConfig(): EnvConfig`. `API_URL` is trimmed and must be an absolute http(s) URL. A missing or invalid value throws an `Error` that names the variable; there is no default. `MONEY_TRACKER_URL` and `HEALTH_AND_FOOD_URL`, the addresses of the tools, default to the local ones and lose a slash at the end (T-165).

## Facts that are not obvious

- The environment is read when `createEnvConfig()` is called, never at module load, so `next build` works without `API_URL`. Keep it that way.
- A new variable goes into the zod schema here, into `EnvConfig` in `packages/shared/core/src/ports/env-config.ts` and into `globalEnv` of `turbo.json`.
- `next.config.ts` of each tool app parses `API_URL` itself, with a localhost default, for the `/api/*` rewrite: build-time config is not application code (T-48).
