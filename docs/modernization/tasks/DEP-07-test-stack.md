---
id: DEP-07
title: Test stack — Vitest 5, jsdom 31, testing-library, testcontainers; fix dead test:e2e
workstream: WS2
status: done
depends_on: [DEP-01]
touches: ["**/vitest.config.*", "**/vitest.setup.*", pnpm-workspace.yaml, package.json, turbo.json]
size: M
human_gate: false
---
## Goal
Bring the test tooling up to date and make every test script real.

## Scope
- **vitest** 4 → 5 in every package (through the catalog). Read the migration guide: config, pool and coverage changes.
- **jsdom** 29 → 31, **@testing-library/\*** → newest, **testcontainers** → newest.
- Check the oxc `jsx: 'react-jsx'` override that the Next-app vitest config needs (memory `next-app-vitest-jsx-preserve`).
- **`test:e2e`**: the root script maps to no task today. Coordinate with ARCH-03:
  - If ARCH-03 has already landed, the script is real and there is nothing to do.
  - If it hasn't, leave the script for ARCH-03 and note that in the PR.

## Acceptance criteria
- `pnpm test --force` is green in every package.
- The test count before and after is reported and identical; no test may be silently skipped.

## Outcome (2026-12-20)
- vitest 4.1.8 → 5.1.2, jsdom 29.1.1 → 31.3.0, `@testing-library/dom` 10.4.1 → 10.4.2, `@testing-library/react` 16.3.2 → 16.3.3, testcontainers 12.0.1 → 12.2.3. Each is the newest stable on the registry and older than the 1440-minute release age.
- **`vitest>vite` override kept and moved 8.0.16 → 8.4.4.** vitest 5 takes `vite` as a peer dependency instead of a direct one. Without the override pnpm fills the peer with the workspace's vite 7.3.5 (the Storybook builder), and the configs rely on Vite 8 (`oxc`).
- No test, assertion or setup file changed. Counts are identical before and after: 169 files / 940 tests (api 51/430, money-tracker 78/362, ui 27/77, shell 5/27, widgets 3/17, shared 2/17, next-shared 3/10), none skipped. `pnpm test --force` was green three times in a row.
- `vitest.config.ts` → `vitest.config.mts` in all seven packages (and the matching `include` entry in `apps/api/tsconfig.json`). vite 8.4 warns that an ESM config in a package without `"type": "module"` will stop loading once the native config loader becomes the default.
- The `oxc: { jsx: 'react-jsx' }` override in `apps/money-tracker` is still needed and still works; `oxc: false` + `unplugin-swc` in `apps/api` is unchanged.
- `test:e2e`: ARCH-03 landed first, the script is real; nothing was changed.

### Vitest 5 breaking changes checked
None needed a code change: the full suite passes unchanged on vitest 5. Changes that apply to this repo: `vite` as a peer dependency (handled by the override), `clearMocks` on by default, hoisted `vi.mock`/`vi.hoisted` only at the top level, class mocks keeping prototype methods, fake timers mocking `Temporal`, `toThrow('')` matching any message, unawaited `resolves`/`rejects` failing the test, config no longer looked up from parent directories (every package has its own), DOM-environment global assignments reaching the jsdom window, 1-based worker ids. Not used here: benchmarks, browser mode, coverage, UI, inline projects, removed entrypoints, `test.sequential`.

## Follow-ups
- `pnpm install` reports one unmet peer: better-auth 1.6.15 allows vitest `^2 || ^3 || ^4` (an optional peer, tests pass). better-auth 1.7 adds `^5`, so DEP-06 clears it.
- The `vitest>vite` override stays until Storybook moves to Vite 8 (DEP-05). After that, declare `vite` once in the catalog as a dev dependency of the packages that run vitest and drop the override.
- No coverage provider is installed (`@vitest/coverage-v8`); adding one is a separate decision.
- The API integration tests still have the known `57P01` teardown race; it did not show up in these runs.
