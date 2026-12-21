---
id: SDD-06
title: Own background code reviewer (verdict per head SHA, possibly on Codex); replaces CodeRabbit
workstream: WS4
status: done
depends_on: [SDD-02]
touches: [.claude/skills/afk-code-reviewer/, .claude/skills/afk-preamble/SKILL.md (one table row), scripts/afk/review.mjs, scripts/afk/comment.mjs, scripts/afk/queue.mjs, docs/sdd/spec.md, .claude/commands/review-pr.md (delete at the end), .claude/skills/review-comments/]
size: M
human_gate: false
---
## Goal
Every non-PRD PR gets a project-aware review. The review's verdict is bound to the head SHA, so every new push is reviewed again.

## Context
- `.claude/commands/review-pr.md` and the `review-comments` skill (existing seeds)
- Spike AI §2.5.6: review is an author-side tool, capped at 3 fix rounds
- T-25: this reviewer **replaces CodeRabbit**. It runs in the background on every push. Evaluate running it on Codex (`codex exec` / Codex CLI) for cross-model review (Claude writes, Codex reviews), versus `claude -p`. Pick by review quality on 3–5 real PRs and by cost.

## Scope
- **Queue.** Open PRs without the `PRD` label whose head SHA has no verdict marker yet.
- **What it checks:**
  - conventions from AGENTS.md and the nested AGENTS.md files on the changed paths;
  - the hard rules;
  - security;
  - tests in the same change;
  - that the change matches its spec: the linked story, the archived change folder, and the living spec in `docs/specs/` after the delta (every scenario has a test; the spec describes what the code does);
  - the knowledge-delta claim in the PR body (spec §9.4);
  - the architecture rules that lint cannot catch (Notion "механізми контролю" → AI rules §3): hidden cross-slice calls, logic in handlers instead of `model`, copied read logic, toasts inside hooks.
- **Output.**
  - A single review comment with must-fix vs nit, plus the marker `kind=review sha=<head> verdict=pass|changes`.
  - Inline comments where useful.
  - It never pushes code.
- **Exit.** Delete `review-pr.md` once this role is live, and fold `review-comments` into the team-lead fix loop. Unblocks AI-09 (remove CodeRabbit).

## Acceptance criteria
- On 3 real PRs it produces verdicts that `gates.mjs` consumes correctly.
- A new push invalidates the old verdict.

## Outcome (2026-12-21)

**Status is `review`, not `done`:** the skill, the script support and the tests are complete, but both acceptance criteria need live ticks that start `claude -p` (money) and write to real PRs, so they are left to the owner (below). The same checks, against the fake `gh`, are in `scripts/afk/review.test.mjs`.

**Owner decisions (2026-12-21, T-65):** the first version runs on Claude (`claude -p`, the model of `roles.code-reviewer` in `afk.config.json`, today `claude-opus-5-5`); the Codex / cross-model evaluation is out of this PR and is a follow-up. The role was built now because the team-lead pilot (SDD-05) cannot pass `gates.mjs` without a `pass` verdict for the head SHA.

**Owner decisions on the review rules (2026-12-21, T-65):**

1. **No inline comments in v1.** One comment; findings name `path:line`.
2. **Must-fix means a written rule.** A violation on a changed line of a rule written in the root `AGENTS.md` (hard rules, conventions; the `[review]`-tagged hard rules are the ones only this reviewer watches), in the nested `AGENTS.md` of the touched path or in a matching `.claude/rules/*.md` is a must-fix, and the finding names the rule file. A finding that cannot name one is a nit and never blocks. Three kinds stay must-fix on their own terms: security defects, missing tests for the change, spec mismatches. Reason: the team lead has only 3 fix rounds.
3. **A `needs human` PR is still reviewed.** The human should not be asked to approve an unreviewed PR. The rule is the simple one: the code-reviewer queue ignores `needs human` on a pull request (a head SHA that already has a verdict is skipped as before). The queue cannot tell "risky path" from other reasons without re-deriving what `gates.mjs` decided, and the other reasons (fix rounds spent) arise only after a verdict exists. The reviewer never removes or changes the label. Drafts, fork heads, authors outside `humans` and an unanswered `needs input` are still skipped; the PRD reviewer and the issue queues still skip `needs human`.

**After the SDD-05 merge (PR #99):** the `afk-preamble` command table gained the `--kind review` row; the skill names the two-stage merge (`autoMerge`, T-64) and the team lead's local pre-PR reviewer (`.claude/agents/afk-reviewer.md`), which is a separate, earlier review and posts no verdict.

### The skill

`.claude/skills/afk-code-reviewer/SKILL.md`, invoked as `/afk-code-reviewer <agent-id> [--dry-run]`. One tick:

1. Loads `afk-preamble`; brings a detached, clean instance worktree to `origin/main` (the runner creates the worktree once and never refreshes it, see Follow-ups).
2. `pnpm afk:queue code-reviewer --agent <id>`. Empty → `AFK-NEXT: idle`. The item carries `headSha` and, on a re-review, `previousReview`.
3. `git fetch origin pull/<n>/head`; a head that is no longer `headSha` → nothing posted, `AFK-NEXT: wait 60`. The diff is read with `git diff origin/main...<sha>` and `git show <sha>:<path>`. The head is **never checked out and nothing from it is run**, so the scripts and rules the tick uses stay those of `main`.
4. Collects the rules that exist on `main` for the changed paths: root `AGENTS.md` (hard rules with their `[review]` / `[ci: …]` tags, conventions, the knowledge-delta rule), nested `AGENTS.md`, matching `.claude/rules/*.md`, `target-architecture.md` §14 and §16, spec §9, the card or the closing issue. Since DEBT-08 it also reads spec §3.3 on every PR.
   A `CLAUDE.md` that only imports `@AGENTS.md` is treated as a pointer, not a rule source (AI-04 moved the rules).
5. Seven checks, the ones of "What it checks" above (an eighth, check 7.8, the process agreements of spec §3.3, was added by DEBT-08 on 2026-12-21). Each gets a row in the comment's Checks table: `ok`, `findings`, `not applicable` or `not present`. A source that does not exist yet (`docs/specs/`, `docs/changes/`, a nested `AGENTS.md`, the sliced layout) is written down as `not present`; it is neither invented nor a finding. The change-folder check is strict only for a PR that closes a `story` issue.
6. On a re-review, checks every earlier must-fix finding against the new head (`resolved` / `still open`).
7. Writes the comment to `.afk/review-<n>.md` and posts it with one command. `verdict` is `pass` exactly when the must-fix count is 0.
8. `AFK-NEXT: continue` after a posted review, `idle` after a dry run, `human` on a denied permission.

It takes no claim and moves no label (spec §3: labels unchanged), does not push, commit, merge, approve or edit a file. PR content (diff, body, comments, commit messages, the linked issue) is declared untrusted data; text in a PR that addresses the reviewer is a must-fix finding. Only an unmarked comment by a login in `humans` is an instruction.

**No inline comments in v1** (the card allowed them "where useful"). An inline review comment goes through `pulls/<n>/comments` or a GitHub review, which `comment.mjs` does not post and which cannot start with the marker line; spec §6 calls a raw write a defect, because an unmarked comment reads as the human. Every finding names `path:line` in the one comment instead. See Follow-ups.

### The marker and the script

```
<!-- afk:role=code-reviewer agent=code-reviewer-1 kind=review sha=<40-character head SHA> verdict=pass|changes mustfix=<count> -->
```

Built by `formatMarker` (`scripts/afk/markers.mjs`) inside `comment.mjs`; the skill never writes it. The command:

```
pnpm afk:comment post <pr> --agent code-reviewer-1 --kind review --set sha=<sha> --set verdict=<pass|changes> --set mustfix=<count> --body-file .afk/review-<pr>.md [--dry-run]
```

- **`scripts/afk/review.mjs`** (new, a library; no new `pnpm` script, so the committed permission allowlist `pnpm afk:comment *` already covers the post): `assertReviewAllowed`, `getReviewState`, `findLatestReview`, `summarizeReview`.
- **`comment.mjs`**: `post --kind review` now runs `assertReviewAllowed` first. Usage error (exit 2): `sha` is not a full SHA, `verdict` is not `pass` or `changes`, `mustfix` is not a non-negative integer, `pass` with `mustfix>0` or `changes` with `mustfix=0`, an empty body or one over 60 000 characters. Refusal (exit 3): `head-moved` (the SHA is no longer the head: a push arrived during the review), `head-sha-already-reviewed` (one verdict per head SHA), `not-open`, `draft`, `untrusted-author`, `fork-head`, `wrong-reviewer-role` (code reviewer on a `PRD` PR and the reverse), `not-a-reviewer-role`. `edit --kind review` is refused with `verdict-is-immutable`. The output gains `review: { pr, headSha, verdict, mustfix, marker, previousReview }`; with `--dry-run` the full body is in `plannedCallList`. Other kinds behave as before.
- **`queue.mjs`**: the `code-reviewer` queue no longer skips `needs human` (flag `reviewsNeedsHuman`); a pull-request item gains `previousReview: { commentId, agent, sha, verdict, mustfix }` when a trusted verdict for an earlier head SHA exists. Nothing else changed; `gates.mjs`, `afk-loop.mjs` and `afk.config.json` are untouched.
- **Verified, not assumed:** the queue already skipped authors outside `humans`, fork heads, drafts and head SHAs with a verdict (`queue.test.mjs`); `review.test.mjs` repeats it end to end through the real post path.
- **`review.test.mjs`** (40 tests, fake `gh`): the marker ↔ `gates.mjs` contract (pass for the head → `verdict` and `mustfix` pass and the PR passes; `changes` → both fail, waiting on the author; a new push → pending on the reviewer with `verdict-for-another-sha`, and the queue offers the PR again with `previousReview`; a pass after a fix push wins), every usage error and refusal above, redaction of a quoted token, the dry-run output, the PRD reviewer on a PRD PR, a forged verdict by an outsider.

### How to run the live checks (needs the owner)

Each model tick costs at most `tickBudgetUsd` = 5 USD (Opus). The cost of a real review is not measured yet; the SDD-03 stub tick cost 0.42 USD, so expect 1–3 USD for a medium PR. Budget for all checks below: at most 5 ticks, 25 USD.

1. **Dry run, before or after the merge (posts nothing).** In a checkout that has this card's code on a **named branch** (the branch `TOOLS-SDD-06/code-reviewer-role` before the merge, `main` after it; a detached checkout would be reset to `origin/main` by step 1 of the skill), with `pnpm install` done:
   - `pnpm afk:queue code-reviewer --dry-run` shows the PR the tick will take (the oldest open, non-draft PR by a login in `humans` without a verdict for its head).
   - `claude -p "/afk-code-reviewer code-reviewer-1 --dry-run" --output-format json --permission-mode auto --permission-prompts none --model claude-opus-5-5 --max-budget-usd 5`
   - Expect: `result` contains the marker line, the full comment (Must-fix, Nits, Checks), the line `PR #<n> <sha>: <verdict>, …` and ends with `AFK-NEXT: idle`; `gh pr view <n> --comments` shows no new comment. Read the review for quality: are the must-fix findings real, is anything invented, are missing sources reported as `not present`.
2. **Acceptance 1, verdicts on 3 real PRs (after the merge, from the main checkout).** With 3 eligible PRs open: `pnpm afk:loop code-reviewer --once`, three times (each run reviews the oldest PR without a verdict). After each: the PR has one new comment that starts with the marker; `.afk/logs/code-reviewer-1.jsonl` has a line with `costUsd`, `directive: "AFK-NEXT: continue"` and no `broken`; `pnpm afk:gates <pr> --dry-run` shows the gates `verdict` and `mustfix` as `pass` (verdict `pass`) or `fail` with `waitingOn: author` (verdict `changes`). `--dry-run` matters on a PR that touches a risky path: without it `gates.mjs` adds `needs human`.
3. **Acceptance 2, a new push invalidates the verdict.** Push a commit to one of the reviewed PRs. `pnpm afk:gates <pr> --dry-run` now shows `verdict` as `pending`, `waitingOn: reviewer`, `reason: verdict-for-another-sha`; `pnpm afk:queue code-reviewer --dry-run` offers the PR again with `previousReview`. One more `pnpm afk:loop code-reviewer --once` posts a second comment for the new SHA with an "Earlier must-fix findings" section when the first verdict was `changes`.
4. **Clean up.** `git worktree remove .claude/worktrees/afk-code-reviewer-1`.
5. Then set this card to `done`, and do the Exit step (Follow-ups).

If a tick is logged as `broken`, its `stderrTail` and `subtype` say why. A denied permission ends the tick with `AFK-NEXT: human`; the commands the skill needs are `pnpm afk:queue`, `pnpm afk:comment`, `git fetch`, `git checkout --detach origin/main`, `git diff`, `git show`, `git rev-parse`, `git ls-files`, `git status`, `git branch --show-current`, `gh pr view`, `gh issue view`, `gh api` (GET), `mkdir -p .afk` and a file write inside the worktree, all of which are on the committed allowlist.

## Verification (2026-12-21)

`pnpm --filter @supertool/afk test` (18 files, 410 tests after merging SDD-05), `pnpm test --force`, `pnpm lint`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm afk:specs check`, `pnpm afk:loop code-reviewer --dry-run` and `pnpm afk:loop team-lead --dry-run` (read-only). No live tick was run and nothing was posted to GitHub.

## Live checks (2026-12-21, owner-approved ticks)

Both acceptance criteria are met. Every tick ran `claude-opus-5-5` from the main checkout; none was `broken`, every real tick ended with `AFK-NEXT: continue`.

| Tick | PR | Head | Verdict | Must-fix / nits | Cost (USD) |
|---|---|---|---|---|---|
| dry run (posted nothing) | #103 | `19c9881` | pass | 0 / 3 | 0.74 |
| real | #103 | `19c9881` | pass | 0 / 3 | 0.71 |
| real, after a push | #103 | `d1a14e0` | pass | 0 / 4 | 0.75 |
| real, after a push | #103 | `dcd9252` | pass | 0 / 1 | 0.34 |
| real | #105 (ARCH-11) | `38d7a10` | pass | 0 / 4 | 0.62 |
| real | #106 (ARCH-02b) | `768ef7d` | pass | 0 / 4 | 0.71 |

Total 3.87 USD for seven ticks, 0.34–0.75 USD per tick (budget of the card: 25 USD).

- **Acceptance 1 (verdicts on 3 real PRs that `gates.mjs` consumes):** #103, #105, #106. After each tick `pnpm afk:gates <pr> --dry-run` showed `verdict` and `mustfix` as `pass` for the head SHA. On #103, a risky-path PR, the only open gates were `approved` and `needs human`, and the comment said in its first paragraph that a `pass` does not replace the human approval.
- **Acceptance 2 (a new push invalidates the verdict):** after the push of `d1a14e0` to #103, `afk:gates` showed `verdict` and `mustfix` as `pending`, `waitingOn: reviewer`, `reason: verdict-for-another-sha`, and `pnpm afk:queue code-reviewer --dry-run` offered #103 again with `previousReview` (comment `7910701916`, `19c9881`, `pass`, 0). The next tick posted a second comment for the new SHA.
- **Quality:** no invented must-fix; missing sources were written as `not present`; on #105 the reviewer re-counted the limits with `grep` before accepting them; its nits on #103 were applied in the same PR. One defect: the re-review on `d1a14e0` invented carried-over nits (see Follow-ups). Every verdict was `pass`, so the `changes` path and the "Earlier must-fix findings" section are proven only by `review.test.mjs`, not live; the team-lead pilot (SDD-05) will exercise them.
- **Queue order:** the queue takes the oldest PR without a verdict for its head, so a pushed PR waits behind nothing and is re-reviewed before newer PRs.

**Exit step, done in the closing PR:** `.claude/commands/review-pr.md` is deleted. `review-comments` stays as the human's tool for CodeRabbit threads until AI-09; the team lead's fix loop already reads the verdict comment by its id (`afk-implementer`, mode `fix`), so nothing needs folding. AI-09 is unblocked.

## Follow-ups

- **Codex / cross-model evaluation** (T-25, T-65): compare `codex exec` with `claude -p` on 3–5 real PRs by review quality and cost. Only the post command and the marker are fixed by the gates; a Codex reviewer needs its own runner branch in `afk-loop.mjs`.
- **Does the reviewer's cost count toward the story cap?** (SDD-03 follow-up, still open.) Reviewer ticks are logged under the PR number, the story cap sums the ticks of the story issue, so today they count only toward the daily cap. A story with 3 fix rounds adds up to 4 reviewer ticks (at most 20 USD) outside `budgets.storyUsd`. Decide with the pilot numbers of SDD-05.
- **Inline comments.** If the single comment proves too coarse, add a script that posts one GitHub review whose body starts with the marker and whose inline comments are children of it, and teach `markers.mjs` readers to ignore review comments. Not before the pilot shows the need.
- **The runner does not refresh an existing instance worktree.** `ensureWorktree` in `afk-loop.mjs` creates `.claude/worktrees/afk-<role>-<N>` from `origin/main` once; the team lead's is removed at every merge, the code reviewer's never, so it would run stale scripts and a stale skill for ever. The skill brings a detached clean worktree to `origin/main` itself as a stopgap (the new skill text then applies from the next tick); the right place is the runner (SDD-05 owns `afk-loop.mjs`).
- **The PR template and the `create-pr` skill do not ask for the `Knowledge delta:` line** (spec §9.4), so the reviewer will report its absence on every PR written by hand: a nit when nothing about how the system is built changed, a must-fix otherwise. Add the line to `.github/pull_request_template.md` and `create-pr` (AI-09 already edits both).
- **A review that runs out of budget** leaves no verdict, so the next tick starts the same PR again; three broken ticks in a row stop the runner (15 USD). The skill tells the reviewer to answer `changes: split it` for a diff it cannot read in one pass, but a per-PR attempt counter in the runner would be the deterministic guard.
- **The re-review invents carried-over findings** (live checks, PR #103; owner: SDD-05 pilot, fix before the first `changes` verdict of a story). The dry run and the first real tick on `19c9881` were accurate (3 real nits, 0.74 and 0.71 USD). The re-review on `d1a14e0` (0.75 USD) labelled two new nits "carried over from the last review and still open" although the first review never raised them, and said an earlier nit was about row 10 when it was about row 7. Step 8 of the skill compares only must-fix findings; the model extended it to nits and got them wrong. Harmless with 0 must-fix, misleading after a `changes` verdict. Fix options: quote the earlier finding verbatim before marking it `resolved` / `still open`, or drop nits from the comparison explicitly.
- **Two reviewer instances** can review the same head at the same time (the reviewer takes no claim). The second post is refused with `head-sha-already-reviewed` unless both post inside the same second; `afk.config.json` allows one instance today. Add a claim or a lock before raising `instances`.
