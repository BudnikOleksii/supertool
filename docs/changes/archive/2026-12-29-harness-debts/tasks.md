# Tasks

Story: #423

No behaviour change

The app stays as it is: the change is in the scripts, lint rules and instructions of the harness.

## Proof of each behaviour

| Behaviour | Proof |
|---|---|
| B1 | `scripts/ops/guard-bash.test.mjs`: the cases with `kill` that ask and with `git push --no-verify` that are denied, also behind grouped flags (`sudo -nu dev`) and the attached value of `xargs -iR` |
| B2 | `packages/lint-config/rules/support/env-read.test.mjs`; the bad fixtures `default-process-import`, `namespace-process-import` and `service-imports-process`, the good one `process-import-without-env` |
| B3, B4 | `scripts/afk/ideas.test.mjs`, "a later round of the review" |
| B5 | `scripts/afk/inbox.test.mjs`, "a pull request without a verdict", with and without an answer of the owner |
| B6 | read in `phase-rules.md` and `docs/ai/knowledge/visual-qa.md`; no test |

- [x] 1. The tests and fixtures, seen failing on the old code.
- [x] 2. The guard, `env-read.mjs`, `ideas.mjs`, `inbox.mjs`.
- [x] 3. The instructions, the spec, §14 of the architecture document, the cards DEBT-07 and DEBT-08 and the board.
