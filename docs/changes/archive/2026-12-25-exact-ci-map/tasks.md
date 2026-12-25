# Tasks

Story: #272

No behaviour change

Only the choice of CI jobs and of the checks before a push changes. No living spec covers it; T-136 in `decisions.md` and `apps/e2e/AGENTS.md` do.

## 1. The path map (behaviours 1, 2, 3, 5)

- [x] 1.1 e2e leaves out the code that never reaches the running app; `apps/e2e/**` still starts it.
- [x] 1.2 A change of the tooling only runs `lint`, `arch-contour`, the two jobs that always run, and `test` with the scope `tooling`.
- [x] 1.3 The scripts that decide or run a CI job start everything; the test follows their imports.

## 2. The root `package.json` (behaviour 4)

- [x] 2.1 `getDiffDecision` compares the file in both commits. The lookup of the scripts that CI runs moved from `scripts/afk/ci-scripts.mjs`, with its tests, so both have one list.
- [x] 2.2 CI and `pre-push.mjs` take the same decision.

## 3. Workflow

- [x] 3.1 The job `test` reads the scope; a missing or unknown one runs all tests (`scripts/ops/ci-workflow.test.mjs`).

## 4. Proof, docs and gates

- [x] 4.1 The old and the new map over the last 100 merges; each rule broken once to see its test fail.
- [x] 4.2 T-136 in `decisions.md`, `apps/e2e/AGENTS.md`.
- [x] 4.3 `pnpm afk:specs check` and `pnpm gates`.
