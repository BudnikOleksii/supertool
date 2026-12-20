---
id: DEP-07
title: Test stack — Vitest 5, jsdom 31, testing-library, testcontainers; fix dead test:e2e
workstream: WS2
status: todo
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
