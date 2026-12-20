---
id: DEP-01
title: Node 26 LTS, pnpm, turbo; pnpm catalog for shared dependencies
workstream: WS2
status: done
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

## Outcome (2026-12-20)
- Node 26.15.1, pnpm 12.30.1, turbo 2.11.17, `@types/node` 26.6.12. No fallback to 24 LTS was needed: Testcontainers, swc and Nest pass on Node 26.
- 22 dependencies shared by two or more manifests moved into the default `catalog:` at their previous versions (`@types/node` is the only one whose version changed).
- `turbo.json`: `.nvmrc` and `packages/lint-config/configs/**` joined `globalDependencies`. Package `lint` tasks read the shared oxlint configs by relative path, outside the workspace dependency graph, so a rule change used to leave their cache valid. `dependsOn` was already correct; `inputs` are left at the default.
- Docker: the `SEED_OPERATOR_PASSWORD` build failure was already fixed on `main` (#20). The real break was corepack, which Node 26 images no longer ship.
- Runtime check ran as `docker compose -p dep01 -f docker/docker-compose.yml up --build` (the `compose:up` command under an isolated project name, so the existing `supertool_postgres-data` volume stayed untouched): sign-in page 200 at `:3000`, API health `database: up`.

## Deviations — need human confirmation
- **`overrides: vitest>vite: 8.0.16`.** pnpm 12 re-resolves vitest onto the workspace vite 7.3.5 (the Storybook builder) without it, which would silently swap the test bundler. The override keeps the previously locked version. Remove it in DEP-05/DEP-07 when Storybook moves to Vite 8.
- **`minimumReleaseAgeExclude` removed, not converted to names.** pnpm 12 supports package-name entries, but a name exempts every future version of that package from the release-age policy. All listed versions were long past the 1440-minute default and install without the list.
- **`npm install --global pnpm@<version>` replaces corepack in both Dockerfiles.** `node:26` images do not include corepack.

## Follow-ups
- Release-age procedure: pick the newest version that is at least one day old. If a newer one is unavoidable, add an exact `name@version` entry to `minimumReleaseAgeExclude` and remove it in the next bump (or enable `minimumReleaseAgeExcludePrune`).
- `allowBuilds` still lists `@prisma/client` and `better-sqlite3`; pnpm 12 no longer installs them (optional peers) and warns that the entries match nothing. Decide whether to drop them.
- The pnpm version is now pinned in three places: `packageManager`, `engines.pnpm` and both Dockerfiles. DEP-08 should bump them together.
- `.npmrc` was not inspected during this task; any pnpm settings there are unverified.
- `.claude/agents/*.md` still say "Node 22 LTS"; AI-01 deletes those files.
- pnpm 12.28+ warns about workspace settings that pnpm 13 will not read; none are used today.
- Remote cache and per-task `inputs` (approach doc items 4–5) are not set up; worth a card once the package count grows in WS3.
