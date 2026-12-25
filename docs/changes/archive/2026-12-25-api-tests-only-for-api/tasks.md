# Tasks

Story: #279

No behaviour change

Only the choice of CI jobs changes. No living spec covers it; T-139 in `decisions.md` and `docs/ai/knowledge/testing.md` do.

## 1. The path map (behaviours 1, 2, 3, 4)

- [x] 1.1 The API tests are a job of their own, `test-api`, with the paths of the API and its workspace dependencies.
- [x] 1.2 `storybook` leaves out `apps/api/**`.
- [x] 1.3 `.github/pull_request_template.md` counts as documentation; the rest of `.github/**` still starts every job.
- [x] 1.4 `scripts/ops/job-inputs.test.mjs`: the dependencies come from the manifests, and no API file reads outside its package.

## 2. Workflow

- [x] 2.1 `test` without the matrix, `test-api`, and its entry in the outputs of `init-env` and in `ci-ok`.
- [x] 2.2 `scripts/ops/ci-workflow.test.mjs`: every job of the map gets its decision and is in `ci-ok`.

## 3. Proof, docs and gates

- [x] 3.1 The old and the new map over the last 100 merges; each rule broken once to see its test fail.
- [x] 3.2 T-139 in `decisions.md`, `docs/ai/knowledge/testing.md`.
- [x] 3.3 `pnpm afk:specs check` and `pnpm gates`.
