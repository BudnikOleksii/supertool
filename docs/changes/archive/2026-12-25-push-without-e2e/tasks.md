# Tasks

Story: #278

No behaviour change

Only the checks before a push change; the app and the job `e2e` stay the same. No living spec covers them; T-138 in `decisions.md`, `apps/e2e/AGENTS.md` and `docs/sdd/spec.md` §3 do.

## 1. The push (behaviour 1)

- [x] 1.1 `runPushChecks` runs the architecture contour only; `pre-push.mjs` no longer imports the e2e runner, and both scripts are synchronous.
- [x] 1.2 A test with the decision of an app change fails when the push starts the suite. It fails on the code of `main`.
- [x] 1.3 The tests of the runner options moved to `scripts/ops/e2e-run.test.mjs`.

## 2. Instructions (behaviours 2, 3)

- [x] 2.1 `AGENTS.md`, `apps/e2e/AGENTS.md`, `testing.md`, `visual-qa.md`, `slice-migration.md` and the protocol of `docs/modernization/README.md`: the pull request runs the suite, one spec runs by hand, the evidence is the CI run.
- [x] 2.2 The skills `create-pr`, `slice-migration`, `afk-preamble`, `afk-team-lead`, the agents `afk-implementer` and `afk-reviewer`, `docs/sdd/spec.md`.

## 3. Proof, docs and gates

- [x] 3.1 A push check of an app change with a watch on Docker: no container.
- [x] 3.2 T-138 in `decisions.md`, a pointer in T-83.
- [x] 3.3 `pnpm afk:specs check` and `pnpm gates`.
