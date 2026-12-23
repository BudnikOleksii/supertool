---
id: DEP-08
title: Automated dependency updates (Dependabot) with exact pins and grouping
workstream: WS2
status: done
depends_on: [DEP-01]
touches: [.github/dependabot.yml, .github/workflows/ci.yml, package.json, scripts/ops/check-pinned-versions.mjs, docker/docker-compose.yml, apps/e2e/docker-compose.yml, apps/api/test/helpers/postgres-container.ts]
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

## Outcome

Decisions approved by the owner, 2026-12-20 (grilling session); recorded as T-59 and T-60 in [decisions.md](../decisions.md).

- **Tool:** GitHub Dependabot, `.github/dependabot.yml` (version 2). No Renovate, no secrets.
- **Release age 3 days:** Dependabot `cooldown` 3 days (npm majors 14 days). `minimumReleaseAge: 4320` is **not** in `pnpm-workspace.yaml` yet: pnpm 12 checks the existing lockfile against it even on `--frozen-lockfile`, and main's lockfile has entries younger than 3 days, so every install would fail (owner, 2026-12-20: ship without it). Until it lands, the 3-day rule for direct dependencies is enforced by worker briefs and the Dependabot cooldown.
- **npm** (`/`): weekly, Saturday 08:00 Europe/Kyiv; at most 4 open PRs; `versioning-strategy: increase` (exact pins stay exact); `rebase-strategy: disabled`; label `dependencies`; commit prefix `chore(deps)` (no `include: scope`, which would produce `chore(deps)(deps-dev): …`).
- **Groups (minor + patch only):** `next-stack`, `nest-stack`, `data-auth`, `forms`, `lint`, `testing`, `storybook`, then `prod-rest` and `dev-rest` for everything else. Majors are never grouped: one PR per package.
- **Ignored:** `@radix-ui/*` until DEP-09; `@types/node` majors.
- **github-actions** (`/` and `/.github/actions/*`): one group for minor + patch, majors separate; first-party actions stay on major tags (T-60).
- **docker** (`/docker`): Node majors ignored (a Node LTS move is a card). **docker-compose** (`/docker`, `/apps/e2e`): Postgres majors ignored; one PR per image across both compose files.
- **Postgres pinned** to `16.16` (both compose files) and `16.16-alpine` (Testcontainers).
- **`pnpm check:pinned-versions`** (`scripts/ops/check-pinned-versions.mjs`) fails when Node (`.nvmrc`, `engines.node`, the `env-versions` action, both Dockerfiles), Playwright (catalog, e2e image tag, `playwright@<v>` run-server) or Postgres (both compose files, Testcontainers) diverge. It runs in the `fmt-check` CI job, which always runs, so a bot PR that bumps one place goes red.
- **Traceability:** Dependabot PRs are exempt from the card/issue rule (T-59).
- **Auto-merge:** off.
- **Merge order:** after DEP-02 and DEP-04; Dependabot starts on merge.

Acceptance (met, 2026-12-20): Dependabot started on the merge of PR #76 and opened grouped PRs with exact versions.

- `lint` group, PR #83 (3 updates, exact pins): green, merged.
- `dev-rest` group, PR #92 (`@fontsource/poppins` 5.2.7 → 5.3.1, exact pin, label `dependencies`, title `chore(deps): …`): all eleven checks green.
- github-actions majors, PRs #79 to #82: one PR per action, green, merged.
- The first `dev-rest` PR (#85) was red: `@hey-api/openapi-ts` 0.99.0 changes the generated client, so `client-drift` failed as designed. The bump was done by hand with a regenerated client (PR #91), and Dependabot closed #85.
- `check:pinned-versions` ran in `fmt-check` on every one of these PRs.
- Majors arrive one PR per package (#86 vite, #87 `@storybook/addon-docs`, #90 `storybook`); a lock-step family cannot go green that way and is handled by its card (DEP-05). The owner decided on 2026-12-21 not to add major groups for such families for now.

## When it runs (checked on 2026-12-23)

- The first weekly run is on Saturday, 2026-12-26: the config is on `main` since Sunday, 2026-12-20.
- Every full run so far started within a minute of a merge that changed `.github/dependabot.yml` (#76, #89, #117, #163). A pull request on another day is therefore expected after such a merge.
- The branches of #86 (vite) and #87 (`@storybook/addon-docs`) stayed after these pull requests were closed by hand as superseded by #95. Dependabot deleted the branch of #90, closed in the same minute.

## Follow-ups

- **Done in #168:** CI installs pnpm with `pnpm/setup`, pinned by commit SHA, so the next pnpm major is not blocked by the setup action.
- `open-pull-requests-limit: 4` hides the rest of a lock-step major family (no PRs came for `@storybook/addon-a11y`, `addon-themes`, `react-vite` 11). Revisit major groups for such families if split PRs keep arriving.

- Enable auto-merge for devDependency patch updates only after the SDD-05 gates exist.
- Separate PR adds `minimumReleaseAge: 4320` once no lockfile entry on main is younger than 3 days (after the DEP-02/04/05 wave); until then the 3-day rule for direct deps is enforced by worker briefs and Dependabot cooldown.
