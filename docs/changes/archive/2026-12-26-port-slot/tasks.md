# Tasks

Story: #312

No behaviour change

Only the way the app is started for e2e and visual QA changes. No living spec covers the e2e runner; `apps/e2e/AGENTS.md` describes it.

## 1. Two port slots (behaviours 1, 2, 3)

- [x] 1.1 `getPortSlot` in `scripts/ops/e2e-run.mjs`: ports, compose project and lock of a slot. Tests in `e2e-run.test.mjs`.
- [x] 1.2 The runner hands them to Docker, Playwright and the lock. Test in `e2e-run-suite.test.mjs`.
- [x] 1.3 `docker-compose.yml` and `environment.ts` read the ports; `turbo.json` lets `SUPERTOOL_PORT_SLOT` through.
- [x] 1.4 An unknown slot stops the run before Docker and the build. Test in `e2e-run.test.mjs`.

## 2. A build of another slot (behaviour 4)

- [x] 2.1 `--build` builds with the API address of the slot, and a run on a foreign build stops with the command that repairs it. Tests in `e2e-run-suite.test.mjs`.

## 3. Proof and docs

- [x] 3.1 Two full suites at the same time, one per slot. The result is in the pull request.
- [x] 3.2 `visual-qa.md`, `apps/e2e/AGENTS.md`, T-145 in `decisions.md`.
- [x] 3.3 `pnpm afk:specs check` and `pnpm gates`.
