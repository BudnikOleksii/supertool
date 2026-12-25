# Tasks

Story: #277

No behaviour change

Only the layout of the CI jobs changes: what a job checks and when it starts stay the same. No living spec covers it; T-137 in `decisions.md`, `apps/e2e/AGENTS.md` and `docs/ai/knowledge/testing.md` do.

## 1. Parallel parts (behaviours 1, 2, 3)

- [x] 1.1 `e2e` runs as two shards, each with its own report artifact; the images are pulled in the background, and the job shows the log of the pull.
- [x] 1.2 `test` runs as the parts `api` and `rest`; the scope `tooling` keeps its one part, and an unknown part fails.
- [x] 1.3 `scripts/ops/ci-workflow.test.mjs`: no package is left out, the shards are complete.

## 2. Runners and setup (behaviours 4, 5, 6, 7)

- [x] 2.1 Every job on `ubuntu-26.04-arm`, `init-env` and `ci-ok` on `ubuntu-slim`.
- [x] 2.2 `pnpm/setup` installs Node.js and restores the store; only `build` saves it, and only on `main`. The test covers the job, the default of the action and the input of `pnpm/setup`.
- [x] 2.3 `ai-setup` and `i18n-parity` run without an install; `storybook` installs Chromium without the system packages.
- [x] 2.4 `ai:check` and `i18n:parity` left the list of root scripts in `scripts/afk/repository.test.mjs`.

## 3. Proof, docs and gates

- [x] 3.1 The number of tests before and after, two full CI runs with their times, a red part and a red shard on a throw-away commit.
- [x] 3.2 T-137 in `decisions.md`, `apps/e2e/AGENTS.md`, `docs/ai/knowledge/testing.md`.
- [x] 3.3 `pnpm afk:specs check` and `pnpm gates`.
