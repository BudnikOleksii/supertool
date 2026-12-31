# Tasks

Story: #440

No behaviour change

The app stays as it is: the change is in the scripts and instructions of the harness.

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | `scripts/afk/remove-lost-scratch.test.mjs` on a real repository, and the merge case of `scripts/afk/afk-loop.test.mjs` |
| B2 | `scripts/ops/guard-bash.test.mjs`, "when the directory is already gone", and the case on a real repository |
| B3 | `scripts/ops/guard-bash.test.mjs`: five cases with `sudo` that ask, a bare push that is denied |
| B4 | `scripts/ops/run-gates.test.mjs`, "keeps the log of the run before" |
| B5 | a run, not done before the merge: the first team lead story after it. It has to show `ls .afk/scratch` before `rm -r .afk/scratch` in the log of the tick, and no removal of a file the phase did not make |
| B6 | read in `docs/ai/knowledge/visual-qa.md`; no test |

- [x] 1. The tests, seen failing on the old code.
- [x] 2. The runner, the guard and the gates script.
- [x] 3. The instructions and the spec.
