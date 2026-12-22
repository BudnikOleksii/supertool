# packages/shared/config — `@supertool/config`

The constants of the platform (architecture doc §1): routes, locales, message namespaces, the tools registry and the limits shared with the API. It may import `@supertool/core` only. No `process.env`, no React, no Next.js. `apps/api` uses it too (T-44).

## Commands

```bash
pnpm turbo run test --filter=@supertool/config --force
pnpm --filter @supertool/config type-check
pnpm --filter @supertool/config lint
pnpm --filter @supertool/config build                    # tsc to dist
```

## Layout

```
src/<segment>/<file>.ts     import @supertool/config/src/<segment>/<file>
```

- `api-limits/`: limits, value lists and input checks that the API validates with and the frontend repeats: `pagination`, `validation`, `transaction-*`, `analytics`, `currency` (with `currency-option-list`, T-110).
- `i18n/`: `locales`, `i18n-namespace`.
- `routes/`: the paths of Money Tracker and the helpers that build a path from an id.
- `tools-registry/`: the list of tools the shell shows.

A constant that two apps or packages need lives here once. A constant of one module stays next to that module.

## Facts that are not obvious

- **Dual package**, same shape as `@supertool/core` (T-110): types from the source, JavaScript from `dist`. Read "Facts that are not obvious" in [packages/shared/core/AGENTS.md](../core/AGENTS.md); all of it holds here.
- A value list or a limit of `api-limits/` and `LOCALE_CODE_LIST` are part of the OpenAPI document. After a change, regenerate the client (`apps/api/AGENTS.md`), or `client-drift` fails.
- `scripts/check-i18n-parity.mjs` reads `src/i18n/locales.ts` as text by its path; `scripts/ops/changed-areas.mjs` and `scripts/ops/turbo.json` name the same path.
- This package sits inside the directory of the legacy `@supertool/shared`, which excludes `config/**` from its turbo inputs and its oxlint run (T-91).
