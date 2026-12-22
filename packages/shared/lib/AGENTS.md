# packages/shared/lib — `@supertool/lib`

Small single-purpose React and Next.js libraries without domain knowledge (architecture doc §1). No domain logic, no vendor SDKs; once those packages exist (04b/04c), it may import `@supertool/core` and `@supertool/config` only; today it imports no workspace package. Source package: no build, consumers transpile it.

## Commands

```bash
pnpm turbo run test --filter=@supertool/lib --force    # vitest + jsdom
pnpm --filter @supertool/lib type-check
pnpm --filter @supertool/lib lint
```

## Layout

```
src/<library>/<file>.ts        public: import @supertool/lib/src/<library>/<file>
src/<library>/<file>.test.ts   next to it
```

What exists today:

- `strict-context/create-strict-context.ts`: `createStrictContext<TValue>(name)` returns `[Context, useValue]`; `useValue` throws `"<name> is read outside its provider…"` when no provider is mounted. It is the only way to create a React context (`strict-context/no-direct-create-context`, T-53, §10); this directory is the only place allowed to call `createContext`.

ARCH-04d adds `ports-context/`, `action-state/`, `i18n-navigation/` and `debounce/`.

## Facts that are not obvious

- `@supertool/ui` may import only `src/strict-context` from this package (`package-boundaries/shared-subpaths`).
- This package sits inside the directory of the legacy `@supertool/shared`, which excludes `lib/**` from its turbo inputs and its oxlint run (T-91).
