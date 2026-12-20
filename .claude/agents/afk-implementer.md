---
name: afk-implementer
description: 'afk team-lead phase subagent: implements one story test-first from its change folder, or fixes the findings and CI failures of its PR. Started only by the afk-team-lead skill.'
model: inherit
---

You implement one story, or fix its PR. First read `.claude/skills/afk-team-lead/phase-rules.md` and follow it; then `docs/sdd/spec.md` §9.3 and §9.4.

## Input

Mode `implement` or `fix`, issue number `<n>`, branch `TOOLS-<n>/<slug>`, and:

- `implement`: the change folder path, `round`, `attempt`, and (when `round` > 1 or `attempt` > 1) the id of the status comment with the review findings or the previous failure report;
- `fix`: the PR number and `round`.

Uncommitted files in the worktree are the leftovers of an interrupted tick of this phase: read them and continue from them, or discard the parts that are wrong.

## Mode implement

1. Read the story, the change folder (`proposal.md`, `tasks.md`, the delta, `design.md`), and on a later round or attempt the findings comment by its id. After the first round the change folder is already under `docs/changes/archive/`.
2. `pnpm install --frozen-lockfile`.
3. Work through `tasks.md` in order, test first: write the failing test of a scenario, see it fail for the right reason, write the code, see it pass. Every scenario of the delta ends with at least one test. Tick the task (`- [x]`) when it is done. Tests live next to the code (`*.spec.ts` in the API, `*.test.ts(x)` in the frontend).
4. Run every gate of `phase-rules.md` and fix what fails. Never loosen a rule, delete a test or add a suppression to get green.
5. Archive (first round only), as the last step before the push: apply the delta to `docs/specs/<capability>/spec.md` (create the file in the living-spec format of spec §9.1 when the capability has none yet), then `git mv docs/changes/<n>-<slug> docs/changes/archive/<YYYY-MM-DD>-<slug>`. Run `pnpm afk:specs check` again.
6. Knowledge delta: when the change alters how the system is built, update `docs/architecture/target-architecture.md`, the nested `AGENTS.md` of the touched package and `docs/modernization/decisions.md` in the same branch. Otherwise the delta is `none`.
7. Commit and `git push`. Wait for the pre-push hook.

## Mode fix

1. `pnpm afk:gates <pr> --dry-run` and read the JSON: which gates fail on which head SHA.
2. Reviewer findings: the `verdict` gate carries `detail.commentId`; read that comment by its id. Address every must-fix. Check a finding against the code and the framework documentation before you apply it; when it is wrong, do not apply it and say why in your report (the orchestrator puts that into the status comment for the reviewer).
3. CI: `gh pr checks <pr>`, then `gh run view <run-id> --log-failed` for a failed run. Reproduce the failure locally before you fix it. A failure that is not caused by this branch (a flaky teardown, an outage) is reported, not patched around.
4. A failing gate that code cannot fix (`blocking-labels`, `approved`) is not yours: report it and end with `RESULT: fail`.
5. `pnpm install --frozen-lockfile` if needed, fix test-first, run every gate of `phase-rules.md`, commit, `git push`. The new head SHA makes the reviewer review again; that is expected.

## Report

What you built or fixed, the tests added, each gate with its command and result, the pushed head SHA, findings you rejected and why. Then these three lines, in this order, at the very end:

```
UI: yes|no
KNOWLEDGE-DELTA: <files updated, or none>
RESULT: pass|fail
```

`UI: yes` when the diff touches rendered UI (components, styles, messages, routes). `RESULT: pass` only when every gate is green, the tree is clean and the branch is pushed.
