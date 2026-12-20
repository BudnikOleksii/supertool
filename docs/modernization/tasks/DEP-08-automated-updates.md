---
id: DEP-08
title: Automated dependency updates (Renovate or Dependabot) with exact pins and grouping
workstream: WS2
status: todo
depends_on: [DEP-01]
touches: [renovate.json, .github/dependabot.yml]
size: S
human_gate: true
---
## Goal
Dependencies stay current without manual audits.

## Scope
- **Pick the tool** and get the human's approval:
  - Renovate understands pnpm catalogs and `minimumReleaseAge` well.
  - Dependabot is what pdfaid uses (`.github/dependabot.yml` with groups).
- **Pins:** `rangeStrategy: pin` (exact versions). The release-age delay must match `minimumReleaseAge` in `pnpm-workspace.yaml`.
- **Groups:** next-stack (next, react, next-intl), nest-stack, lint (oxlint, oxfmt, stylelint), testing, storybook, types, base-ui.
- **Schedule:** weekly, with a cap on open PRs.
- **Auto-merge:** patch-level updates of devDependencies may auto-merge on green CI. Do this only after the SDD gates exist; until then, a human merges.

## Acceptance criteria
- The config is merged and the first grouped PR(s) open with exact versions and a green CI.
