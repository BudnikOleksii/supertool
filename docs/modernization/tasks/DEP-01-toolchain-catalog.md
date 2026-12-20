---
id: DEP-01
title: Node 26 LTS, pnpm, turbo; pnpm catalog for shared dependencies
workstream: WS2
status: todo
depends_on: []
touches: [.nvmrc, package.json, pnpm-workspace.yaml, pnpm-lock.yaml, apps/*/package.json, packages/*/package.json, .github/actions/env-versions/action.yml, docker/**/Dockerfile, turbo.json]
size: M
human_gate: false
---
## Goal
Bring the toolchain up to date and give every shared dependency a single version source, so later upgrades are one-line changes.

## Context
- `workstreams/ws2-deps.md`
- `context/current-state.md` → Dependencies
- Memories: `turbo-globalenv-new-vars`, `turbo-cache-masks-gate-results`, `docker-api-build-needs-seed-operator-password`

## Scope
- **Node** → the newest Node 26 LTS patch (T-27; 26.15.1 on 2026-12-17). Update every place that pins it: `.nvmrc`, the root `engines`, `.github/actions/env-versions/action.yml`, and both Dockerfiles (`node:26.x-alpine`). Set `@types/node` to the matching 26.x. If Testcontainers, swc or Nest break on 26, fall back to the newest 24 LTS and record why in the PR and in `decisions.md`.
- **pnpm** → newest stable, set in `packageManager` and `engines`. Check the changelog for breaking changes to `minimumReleaseAge` and catalog behaviour.
- **turbo** → newest 2.x.
  - Review `turbo.json`: `globalDependencies`, `dependsOn: ["^task"]`, `inputs`.
  - The pdfaid approach doc ("Кешування як передумова гранулярності") explains why: these settings must be right before more packages arrive.
- **pnpm catalog.** Every dependency used by 2 or more manifests moves into `catalog:` in `pnpm-workspace.yaml`, still at exact versions. Manifests use `"catalog:"`.
- **`minimumReleaseAgeExclude`.** Replace the exact-version entries with package names, if the pnpm version supports that. Otherwise document the procedure.
- **Docker.** Fix `docker compose up --build`, which failed because `SEED_OPERATOR_PASSWORD` was required at build time. Check that it is still broken first.

## Out of scope
Bumping framework or library versions. Those are DEP-02..07. The catalog migration keeps the current versions.

## Acceptance criteria
- `grep -rE '"(react|typescript|vitest|oxlint|zod|next-intl|better-auth)": "[0-9]' apps packages` finds nothing; all of them use `catalog:`.
- Node 26 runs without engine warnings.
- All CI jobs are green.
- `pnpm compose:up` brings the stack up and the app works at `:3000`.

## Verification
`pnpm install && pnpm build && pnpm test && pnpm lint && pnpm type-check && pnpm stylelint` (with `--force` on turbo), then the CI run, then `pnpm compose:up`.
