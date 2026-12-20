---
id: ARCH-03
title: Playwright e2e + visual baselines for key flows
workstream: WS3
status: todo
depends_on: [DEP-01]
touches: [apps/e2e/, package.json, turbo.json, .github/workflows/ci.yml, pnpm-workspace.yaml]
size: M
human_gate: false
---
## Goal
Make "no behaviour change" provable for every later upgrade and migration. The same suite also becomes the SDD bug hunter's base.

## Context
- No Playwright tests exist today, and the root `test:e2e` script is dead.
- Memories: `visual-qa-via-playwright-cli`, `live-ui-capture-gotchas` (auth pinned to `:3000`, seeded operator credentials, a data-rich month), `seed-idempotent-truncate-before-reseed`.
- The BMAD visual-QA captures show the expected screens. AI-03 removed them from the tree; `docs/history/bmad/README.md` explains how to read them from git history.
- pdfaid has `apps/e2e` and skills such as `playwright-atomic-snapshot-spec` and `e2e-testing-patterns`. Use them for ideas only.

## Scope
- **Package.** Create `apps/e2e` with `@playwright/test` at the newest version, via the catalog.
- **Setup.** It runs against the docker-compose stack, or `pnpm dev` + the API + Postgres. The seed must be deterministic (truncate, then seed). Sign-in happens once and is reused through a storage-state file.
- **Flows** (one spec each, data-testid or role selectors):
  - sign-up and sign-in;
  - onboarding;
  - the dashboard (period switch);
  - transactions: add, edit, delete, bulk delete, filter, sort, search, by-category drill-down;
  - categories CRUD;
  - import;
  - export;
  - settings: change password, delete account;
  - locale switch;
  - theme switch;
  - mobile drawer.
- **Visual baselines.** Use `toHaveScreenshot` for key screens in both themes and at mobile and desktop widths, with a tolerance. Store the baselines in the repo and keep them small.
- **CI.** Add an `e2e` job (Postgres service + build) and make root `test:e2e` real. This may be marked non-required at first if it is flaky, but give it a card to become required.

## Acceptance criteria
- `pnpm test:e2e` is green locally, 3 runs in a row with no flakes.
- The CI job is green.
- A short recipe in `apps/e2e/AGENTS.md` (plus a `CLAUDE.md` pair) covers how to run the suite, update baselines, and reset data.
