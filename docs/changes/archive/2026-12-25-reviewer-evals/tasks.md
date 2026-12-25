# Tasks

Story: #260

No behaviour change

The product does not change. The contract is `docs/sdd/spec.md` §3.4; T-143 in `decisions.md` has the reason.

## 1. The script (behaviours 1 to 7)

- [x] 1.1 `scripts/afk/evals.mjs` (`run`, `check`), `eval-suite.mjs` (cases, hash, grades, check) and `eval-replay.mjs` (one replay in its own worktree), with `evals.test.mjs` on a stand-in for `claude`.
- [x] 1.2 The optional `evals` path in `afk.config.json` and its schema.
- [x] 1.3 `pnpm afk:evals check` in the job `ai-setup` and in `pnpm gates`.

## 2. The cases

- [x] 2.1 `docs/sdd/evals/code-reviewer/cases.json` with the nine cases of the story, and the patches of the two that need one.
- [x] 2.2 The full run on the skill of `main`, with its record.
- [x] 2.3 A run with step 7.5 and the section "Story items" cut out of the skill, with its record.
- [x] 2.4 The transcripts of the defect cases read no pull request body, no comment and no later record of the defect.

- [x] 2.5 The skill holds test files against the written rules (steps 7.1 and 9), because `values-listed-twice` was red. It is no longer a hold-out.
- [x] 2.6 `clean-config` is replaced by `clean-validation` (#144): its commit had the defect of `values-listed-twice`. Accepted by the owner.
- [x] 2.7 The full run on the changed skill and case list, with its record: nine of nine green.
- [x] 2.8 Step 9 never makes a broken hard rule a nit (from the review of #305), with a green smoke record.

## 3. Docs and gates

- [x] 3.1 Spec §2, §3.4 and §5, T-143, `docs/ai/knowledge/testing.md`.
- [x] 3.2 `pnpm gates` is green on the last commit.
