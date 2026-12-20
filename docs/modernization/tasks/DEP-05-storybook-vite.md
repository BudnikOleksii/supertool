---
id: DEP-05
title: Storybook 11 + Vite 8
workstream: WS2
status: todo
depends_on: [DEP-04]
touches: [apps/storybook/, pnpm-workspace.yaml]
size: S
human_gate: false
---
## Goal
Upgrade to Storybook 11 and Vite 8, and keep every story rendering.

## Scope
- Bump storybook and its addons 10 → 11, and vite 7 → 8.
- Run the official automigration (`storybook automigrate`) and review its diff. Never accept it blindly.
- Check that every story renders in both themes.
- Optional, with human approval: add `@storybook/addon-vitest` (or the current equivalent) for story smoke tests, since storybook has no tests today. If you do, record it as a follow-up card.

## Acceptance criteria
- `pnpm --filter storybook build` is green.
- Spot-checked stories render (atoms, molecules, shell) in both themes.
