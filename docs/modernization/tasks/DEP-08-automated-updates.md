---
id: DEP-08
title: Automated dependency updates (Dependabot) with exact pins and grouping
workstream: WS2
status: review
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

Acceptance (open): the first Saturday run opens grouped PRs with exact versions and green CI. Then set `status: done`.

## Follow-ups

- Enable auto-merge for devDependency patch updates only after the SDD-05 gates exist.
- Separate PR adds `minimumReleaseAge: 4320` once no lockfile entry on main is younger than 3 days (after the DEP-02/04/05 wave); until then the 3-day rule for direct deps is enforced by worker briefs and Dependabot cooldown.
