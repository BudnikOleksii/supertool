---
id: DEBT-09
title: Storybook a11y gate with @storybook/addon-vitest
workstream: backlog
status: todo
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
