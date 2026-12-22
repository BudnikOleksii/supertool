---
id: DEBT-09
title: Storybook a11y gate with @storybook/addon-vitest
workstream: backlog
status: done
depends_on: [DEP-09]
touches: [apps/storybook/, pnpm-workspace.yaml, turbo.json, .github/workflows/ci.yml]
size: S
human_gate: false
---
## Goal
The accessibility check of every story (`a11y: { test: 'error' }` in `apps/storybook/.storybook/preview.ts`) fails a gate, instead of being visible only to someone who opens Storybook.

## Context
- Split out of DEBT-06 item 12 by the triage of 2026-12-21; it also closes the follow-up of DEP-05 ("`@storybook/addon-vitest` for story smoke tests").
- Storybook 11 removed test-runner support, so `@storybook/addon-vitest` is the upstream route. The owner approved this new dev dependency on 2026-12-21.
- It runs after DEP-09d on purpose: the gate should check the components rewritten on Base UI, not code that is about to be replaced.
- `turbo run test` runs Vitest only today; `apps/storybook` has no test script.

## Scope
- Add `@storybook/addon-vitest` (exact version, newest stable that is at least 3 days old) and whatever it needs to run stories as Vitest tests in a browser. Read the current Storybook docs first; do not work from memory.
- Wire it into `pnpm test` (or a dedicated task) and into CI, including the path map in `scripts/ops/changed-areas.mjs` if a new job is added.
- Fix or record every a11y violation the gate reports. Confirm the Dialog `Open` story is clean.

## Out of scope
New stories, visual regression of stories, the other items of DEBT-06.

## Acceptance criteria
- A story with a deliberate a11y violation makes the gate fail locally and in CI; the proof is in the PR.
- Every existing story passes, or its violation is listed in the PR with an owner card.
- DEBT-06 item 12 and the DEP-05 follow-up are marked closed.

## Verification
`pnpm test --force`, `pnpm --filter @supertool/storybook build`, the deliberate-violation proof.

## Outcome (2026-12-21)
- `@storybook/addon-vitest` 11.0.7 (matches `storybook` 11.0.7), with `vitest` (catalog, 5.1.2), `@vitest/browser-playwright` 5.1.2 and `playwright` 1.66.1 (both in the default catalog, decision T-87). The addon is registered in `.storybook/main.ts`; `apps/storybook/vitest.config.mts` runs the `storybook` project in headless Chromium.
- `apps/storybook` has `test` and `test:watch` scripts, so `pnpm test` runs every story. No new CI job: the `test` job runs the other packages first (`pnpm test --filter='!@supertool/storybook'`), then installs the Chromium headless shell and runs the story tests in their own step, so `scripts/ops/changed-areas.mjs` is unchanged. In one turbo run with the API integration specs, the story iframes starved on the CI runner and timed out (`did not become ready within 60000ms`, `Failed to fetch dynamically imported module`); alone they pass in about 7 s.
- `optimizeDeps.include` in `viteFinal` now names the `@supertool/shared` sub-paths the widgets import (`@supertool/widgets > @supertool/shared/...`). The bare `@supertool/shared` entry resolved to nothing (the package exports sub-paths only), and Vitest browser mode, unlike `storybook dev`, does not discover those CommonJS sub-paths by itself: the two auth form stories failed to import. A new `@supertool/shared` sub-path imported by a widget must be added to the list; a missing one fails the story import loudly.
- One violation found and fixed: the Combobox popup (`role="dialog"`) had no accessible name (`aria-dialog-name`) in the `Open` story. The popup now takes `searchLabel` as its `aria-label`, with a unit test. No visible change.
- The Dialog `Open` story is clean. All 93 stories pass; no story violation is left to record.
- Deliberate-violation proof: a temporary story rendering an unnamed `Button` failed with `button-name`, locally and in CI; the PR body quotes both. The story was removed before merge.
- The stories run in the default `light` theme only; a dark-theme pass (the `initialGlobals` option of `storybookTest`) is not part of the gate.

## Follow-ups
- DEBT-06 item 12 and the DEP-05 follow-up on `@storybook/addon-vitest` are closed by this card.
