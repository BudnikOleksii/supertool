---
id: DEP-10
title: CI optimization — run only the jobs a change needs
workstream: WS2
status: todo
depends_on: [ARCH-03]
touches: [.github/workflows/ci.yml, .github/actions/, turbo.json]
size: M
human_gate: true
---
## Goal
A pull request runs only the CI jobs its diff can affect, without weakening any gate. A PR that changes only Markdown must not build, test and type-check the whole monorepo.

## Context
- Requested by the owner on 2026-12-20, after a day of docs-only modernization PRs that each ran the full pipeline.
- `.github/workflows/ci.yml` today: `init-env`, then `lint`, `fmt-check`, `type-check`, `stylelint`, `build`, `test`, `i18n-parity`, `client-drift` on every pull request, with no path conditions. ARCH-03 adds an `e2e` job, the heaviest one; ARCH-02 and AI-05 add `arch-contour` and `ai-setup`.
- `docs/sdd/spec.md` §10: `gates.mjs` merges on "required CI checks green on the head SHA". SDD-04 turns the checks into required ones through branch protection.
- `workstreams/ws2-deps.md`; DEP-01 already reviewed `turbo.json` `globalDependencies` and `inputs`.

## The trap to design around
A required check that is skipped by a workflow-level `paths` / `paths-ignore` filter never reports, so the PR waits forever. Skipping therefore happens **inside** the workflow, and branch protection requires one aggregate job that always runs.

## Scope
- **Change detection.** One early job computes which areas the diff touches (for example `docs`, `frontend`, `api`, `styles`, `messages`, `ci`, `deps`) from the changed paths against the merge base. Prefer plain `git diff --name-only` in a small tested script over a third-party action; if an action is used, pin it by commit SHA.
- **Job conditions.** Each job declares the areas it needs. Proposed starting map, to be approved by the human before implementation:

  | Job | Runs when the diff touches |
  |---|---|
  | `fmt-check` | anything the formatter covers (it covers Markdown, so it always runs) |
  | `ai-setup` (AI-05) | instruction files, `docs/**`, `.claude/**` |
  | `lint`, `type-check` | any source, config, lockfile or CI file |
  | `stylelint` | `**/*.{scss,css}`, stylelint config, lockfile |
  | `build`, `test` | any source, config, lockfile or CI file |
  | `i18n-parity` | `**/messages/**`, the parity script |
  | `client-drift` | `apps/api/**`, the generated client, the generator config, lockfile |
  | `e2e` (ARCH-03) | `apps/**`, `packages/**`, `docker/**`, lockfile |
  | `arch-contour` (ARCH-02) | `apps/**`, `packages/**`, lint config |

  A change to `ci.yml`, `turbo.json`, the lockfile or the root `package.json` runs everything.
- **Aggregate gate.** A final job (`ci-ok`) with `if: always()` that fails when any needed job failed or was cancelled and passes when the rest succeeded or were skipped on purpose. It becomes the single required check.
- **Pushes to `main`** keep running the full pipeline, so a wrong path map is caught after the merge at the latest.
- **Within a job.** Evaluate `turbo run … --affected` (or `--filter=...[origin/main]`) for `lint`, `type-check`, `test` and `build`, and whether a remote or `actions/cache`-backed turbo cache pays off. Keep each only if a measurement shows a gain; memory `turbo-cache-masks-gate-results` is the warning about stale cache replays.
- **Measure.** Record wall-clock and billed minutes before and after for three PR shapes: docs-only, one package, lockfile change.

## Out of scope
Changing what any gate checks; self-hosted runners; splitting the workflow into several files unless the aggregate gate requires it.

## Human gate
The human approves the job-to-paths map before implementation: a path wrongly left out of a job's condition is a silently skipped gate.

## Acceptance criteria
- A Markdown-only PR runs `init-env`, change detection, `fmt-check` (plus `ai-setup` once it exists) and `ci-ok`, and nothing else.
- A PR touching `apps/api/**` runs every job that can be affected by it, including `client-drift` and `e2e`.
- Negative proof for the aggregate gate: a PR with a deliberately failing needed job leaves `ci-ok` red; a PR whose jobs are all skipped leaves it green.
- The change-detection script has unit tests for the path map.
- The before/after measurements are in the PR.

## Verification
Open three throw-away PRs (docs-only, one package, lockfile) and compare the executed jobs against the map; `gh run view` shows skipped versus executed jobs.

## Follow-ups
- DEP-11 runs e2e on pre-push with its own "can this diff affect the app" path list. Keep one source for that list: whichever card lands second reuses the other's script.
- CI disk and time: check whether the `e2e` job's image pulls and builds are cached between runs, and that no job leaves containers running on a reused runner.
- SDD-04: branch protection requires `ci-ok` only, not the individual jobs.
- SDD-02: `gates.mjs` reads `ci-ok` as "required CI".
