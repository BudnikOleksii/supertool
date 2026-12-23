---
id: DEP-10
title: CI optimization — run only the jobs a change needs
workstream: WS2
status: done
depends_on: [ARCH-03]
touches: [.github/workflows/ci.yml, .github/actions/, turbo.json, scripts/ops/]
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

## Outcome (2026-12-20)
Status `done` (2026-12-21): implemented and green on PR #65; the five items that were open after it are closed:

1. **Done: the owner approved the job-to-paths map** below on 2026-12-21 (human gate), including that a Markdown file inside `apps/**` or `packages/**` counts as docs.
2. **Done: a Markdown-only PR was observed** (PR #69, run `50663087951`): `init-env`, `fmt-check` and `ci-ok` ran and passed, the other eight jobs were skipped, and the PR was `CLEAN`/mergeable under the old eight-check ruleset.
3. **Done: the negative proof was observed on live PRs** (2026-12-20). PR #90 (run `50688109261`): `build` and `test` failed, `ci-ok` failed. PR #87 (run `50673915159`): `build` failed, `ci-ok` failed, and the PR was `BLOCKED` by the ruleset while GitHub still reported it as mergeable without conflicts.
4. **Done: the three PR shapes are measured** (see Measurements).
5. **Done: the ruleset requires `ci-ok` only** (owner-approved, 2026-12-20). The PR #65 command ran as written; `gh api repos/BudnikOleksii/supertool/rules/branches/main` shows `required_status_checks: [ci-ok]`, and every other rule of "Base" is unchanged. `e2e` is now required in effect through `ci-ok`.

### What was built
- `scripts/ops/changed-areas.mjs`: the single path map, with unit tests and a dry run (`node scripts/ops/changed-areas.mjs --paths <path…>`, or `--base <ref> --head <ref>`). The pre-push hook of DEP-11 uses the same file.
- `init-env` runs it on the pull request's merge commit (`HEAD^1..HEAD`, checkout depth 2, renames split into delete + add) and exposes one output per job. If the diff cannot be computed, every job runs. Pushes to `main` run everything.
- Each job has `if: !cancelled() && needs.init-env.outputs.<job> != 'false'`. A job skipped this way reports "Success" to required checks (GitHub docs, "Using conditions to control job execution"), so the current required list keeps working. Because the condition is "not explicitly switched off", a failed or cancelled `init-env` no longer skips the jobs: they start and fail in the setup action, which now requires the Node version from `init-env`. Before this change a failed `init-env` skipped all eight required jobs, which GitHub counts as passed.
- `ci-ok` (`scripts/ops/ci-ok.mjs`, unit-tested) always runs and fails when `init-env` or any job failed or was cancelled, or when a job was skipped that change detection did not switch off.
- The `e2e` job uses the same runner as the hook, which removes the stack itself; the final `stack:down` step stays as a backstop.

### Final job → paths map
Checked in this order: a path of the first group runs everything; a docs path triggers nothing; any other path is "code".

| Group | Paths |
|---|---|
| Runs everything | `.github/**`, `scripts/ops/**`, `turbo.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, root `package.json`, `.nvmrc`, `.npmrc`, `.gitignore`, `afk.config.json`, and **any path that is in none of the groups** (an unknown root file) |
| Docs (only the jobs that always run) | `**/*.md`, `docs/**`, `.claude/**`, `.agents/**`, `.coderabbit.yaml`, `.mcp.json`, `skills-lock.json` |
| Code | `docs/specs/**`, `docs/changes/**` (inputs of the `afk` tests, so not docs), `apps/**`, `packages/**`, `docker/**`, `scripts/**`, `.husky/**`, `.oxlintrc.json`, `.oxfmtrc.json`, `.lintstagedrc.mjs`, `.editorconfig`, `.dockerignore`, `.env.example`, `.stylelintignore`, `stylelint.config.js`, `tsconfig.json`, `commitlint.config.ts` |

| Job | Runs when |
|---|---|
| `fmt-check`, `ai-setup` | always |
| `lint`, `type-check`, `build`, `test` | any code path |
| `stylelint` | `**/*.scss`, `**/*.css`, `stylelint.config.js`, `.stylelintignore`, `packages/stylelint-config/**`, any nested `package.json` |
| `i18n-parity` | `**/messages/**`, `scripts/check-i18n-parity.mjs`, `packages/shell/src/components/theme-switcher/constants.ts`, `packages/shared/src/constants/locales.ts` |
| `client-drift` | `apps/api/**`, `packages/shared/**`, `packages/typescript-config/**` |
| `e2e` | `apps/**`, `packages/**`, `docker/**`, `.dockerignore` |

Differences from the starting map: `lint`/`type-check`/`build`/`test` are not split further (erring on running); `.github/**` as a whole, `pnpm-workspace.yaml`, `.nvmrc`, `.npmrc`, `.gitignore` and the detection scripts themselves also run everything; `client-drift` covers all of `packages/shared` (the generator config and the client live there, and the API build depends on it); a Markdown file inside `apps/**` or `packages/**` counts as docs.

Assumption to keep true: apart from `docs/specs/**` and `docs/changes/**`, no gate reads `docs/**`, `.claude/**` or a `*.md` file, except the two jobs that always run: `fmt-check` formats them and `ai-setup` (AI-05) checks them. A future job that reads docs must add its paths to the map or always run.

### Measurements
Full pull-request run before this change (run 50658211504, 2026-12-20): 2 min 37 s wall-clock, ten jobs. Per job: `init-env` 5 s, `i18n-parity` 26 s, `fmt-check` 27 s, `stylelint` 29 s, `lint` 30 s, `client-drift` 37 s, `build` 53 s, `type-check` 1 min 24 s, `test` 1 min 54 s, `e2e` 2 min 21 s. The run of PR #65 after the change is in the PR body.

After the change (2026-12-20, wall-clock of the run; job time is the sum of the job durations):

| Shape | Run | Jobs executed | Wall-clock | Job time |
|---|---|---|---|---|
| Docs-only (`docs/modernization/**`), PR #84 | `50673846128` | `init-env`, `fmt-check`, `ci-ok`; eight skipped | 2 min 38 s (queued behind ten Dependabot runs; the same shape took 1 min 2 s in run `50663087951` and 1 min 19 s in `50672473607`) | 43 s |
| Code in apps and packages, no lockfile, PR #72 | `50666798997` | all eleven | 2 min 47 s | 9 min 1 s |
| Lockfile and one `package.json`, PR #92 | `50690021768` | all eleven | 2 min 49 s | 8 min 7 s |

A docs-only PR now costs about a twelfth of the job time of a full run. A change to one package still runs every job: the map does not split `lint`, `type-check`, `build` and `test` by package, and any path under `apps/**` or `packages/**` also starts `e2e`.

### `turbo --affected` and a turbo cache in CI: not adopted
Checkout and `pnpm install` take 20 to 25 s of every job, which is most of the five short jobs; `--affected` cannot shorten that, and those jobs are now skipped as a whole when not needed. It could shorten `test`, `type-check` and `build` for a change in one package, but the root-level steps (`oxlint`, `tsc -p tsconfig.json`) run regardless and no measurement was taken. A turbo cache restored by `actions/cache` was not tried either: the gates are meant to run cold (memory `turbo-cache-masks-gate-results`).

## Follow-ups
- Measure `turbo run test type-check build --affected` on a one-package PR, and adopt it only with numbers.
- e2e image pulls: the job pulls `postgres:16` and the Playwright image (about 1 GB compressed) on every run; they are not cached between runs. Options to measure: `docker save`/`load` through `actions/cache`, or running the job in the Playwright image as a job container.
- One job installs dependencies per gate (nine installs). Merging the five short jobs into one would save about four installs but changes the names of the required checks; possible after the ruleset requires `ci-ok` only.
- The `e2e` job failed once on `main` after the DEP-06 merge (run 50658775103) while the same commit passes locally; not investigated here.
- DEP-11 runs e2e on pre-push with its own "can this diff affect the app" path list. Keep one source for that list: whichever card lands second reuses the other's script.
- CI disk and time: check whether the `e2e` job's image pulls and builds are cached between runs, and that no job leaves containers running on a reused runner.
- SDD-04: branch protection requires `ci-ok` only, not the individual jobs.
- SDD-02: `gates.mjs` reads `ci-ok` as "required CI".
