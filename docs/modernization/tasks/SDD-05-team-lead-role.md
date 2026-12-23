---
id: SDD-05
title: Team-lead role (story-cycle → issue-driven), piloted on small real stories
workstream: WS4
status: in-progress
depends_on: [SDD-03, SDD-04]
touches: [.claude/skills/afk-team-lead/, .claude/agents/afk-*.md, .claude/skills/afk-preamble/, scripts/afk/afk-loop.mjs, scripts/afk/queue.mjs, scripts/afk/gh.mjs, afk.config.json, docs/sdd/spec.md, .claude/skills/story-cycle/ (delete at the end)]
size: L
human_gate: true
---
## Goal
One `ready` story issue goes to a merged PR without a human in the loop, and several stories can run in parallel.

## Context
- `.claude/skills/story-cycle/SKILL.md`: the state machine, the NEXT directive, the Autonomy Preamble, and the visual-QA discipline. Port its ideas; don't copy its BMAD coupling.
- Notion "1. Ролі" → Team lead
- superpowers: subagent-driven development (implementer → spec reviewer → quality reviewer)
- Matt Pocock: TDD, diagnosing-bugs

## Scope
- **State machine per story.** Each heavy phase runs in a fresh subagent:
  1. Claim. Create the worktree and branch `TOOLS-<issue#>/<slug>`.
  2. Write the change folder `docs/changes/<issue>-<slug>/` (proposal, tasks, spec delta; design only when needed): a spec-writer subagent, then a spec-reviewer subagent, at most 2 rounds (spec §9, T-39). For ARCH-08 slices the proposal links to the card, `tasks.md` holds the slice-migration Inventory + Mapping, and the delta is the baseline spec of the migrated behaviour.
  3. Implement with TDD (implementer subagent). Run the gates (lint, types, tests, fixtures) with `--force`. As the last step, apply the delta to `docs/specs/<capability>/spec.md`, move the change folder to `docs/changes/archive/`, and write the knowledge delta (or state there is none).
  4. Local code review plus visual QA for UI work: both themes and interactive states, holding the dev-server lock.
  5. Open the PR with `closes #N`. Return `AFK-NEXT: wait` for CI and reviews. Do fix rounds, at most 3, then `needs human`.
  6. When `gates.mjs` passes: with `autoMerge` off (the pilot, T-64 stage 1) the runner stops and the owner merges; the next tick closes the story if needed, runs `unblock.mjs` (T-32), releases the claim and removes the worktree. With `autoMerge` on (stage 2) the runner (not the model) squash-merges at the reviewed head SHA and does the same cleanup.
- **Retry limits and safety** come from the spec.
- **Pilot (T-63).** Turn 3–5 small, independent, real tasks into `story` issues: first "lint the root `*.mjs` scripts" (a DEP-02 follow-up; no UI, no risky path), then a `.github/**` task (the risky-path / `approved` branch) and a UI task (visual QA and the dev-server lock). The ARCH-08 slices are not stories (T-118). Run 1 instance. A second instance is allowed only after prototype check 2 passed and the machine load of one full story is measured (T-35).
- **Measure.** Prototype check 3 (median cost of the first three size-M stories against the 50 USD threshold). Cost per story, the number of fix rounds, and how often `needs human` happens. Write the numbers to `docs/sdd/pilot-report.md`.
- **Retire `story-cycle`.** Delete the skill once the pilot passes.
- **Move the remaining cards.** The remaining modernization cards become issues (README → "After SDD-05 lands").

## Human gate
The human watches the first story tick by tick (`--once`) before parallel runs are allowed.

## Acceptance criteria
- At least 3 stories reach a passed gate autonomously and are merged (by the owner in stage 1) with all gates green, with no human commits on those PRs.
- No double claims and no dangling claims across the pilot.
- `pilot-report.md` is written.

## Owner decisions (2026-12-21, grilling)

- **T-63 — pilot backlog.** The pilot does not wait for ARCH-08. Its first stories are 3–5 small independent real tasks: "lint the root `*.mjs` scripts" (a DEP-02 follow-up; no UI, no risky path), then a `.github/**` task (the risky-path / `approved` branch), then a UI task (visual QA and the dev-server lock). The ARCH-08 slices are not stories (T-118). **Consequence:** the stories are heterogeneous, so the median cost for prototype check 3 is less representative than it would be on uniform slices; read it as a first measurement, not as the budget for a slice. The skill therefore does not assume a story is an ARCH slice: the Inventory + Mapping in `tasks.md` and the baseline spec as the delta apply only when the story says it is a slice migration.
- **T-64 — auto-merge in two stages; pilot story cap.** Stage 1: the owner merges (`autoMerge: false`). Stage 2: auto-merge is switched on later by a separate owner-approved config PR and applies only to `story` issues handled by the afk runner; every other PR is merged by the owner as today. `budgets.storyUsd` is 60 for the pilot (was 150); `dailyUsd` stays 150.
- The human gate stays: the owner watches the first story tick by tick (`--once`).

## Outcome — build (2026-12-21)

**Status is `in-progress`:** the role, its subagents and the runner changes are built and unit-tested. Nothing was run live: no tick, no `claude -p`, no issue, label or comment. What is left is listed at the end.

### Skill flow

`.claude/skills/afk-team-lead/SKILL.md` runs one phase per tick (T-36). It reads `pnpm afk:queue team-lead --agent <id>`, picks the phase from the item, runs it, posts one `kind=status` marker through `pnpm afk:comment` and ends with `AFK-NEXT:`.

| Phase                   | Runs in                                                                             | What the tick does                                                                                                                                                                                | Status written                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `claim` (item not held) | the orchestrator (`claude-sonnet-5-6`)                                              | `afk:claim claim` (or `takeover` for a stale claim); reads the story; reuses the one remote `TOOLS-<n>/*` branch or creates `TOOLS-<n>/<slug>` from `origin/main` and pushes it                   | `phase=spec round=1`; after a takeover the old phase and round; after `needs human` the `resume.phase` with fresh counters                      |
| `spec`                  | subagent `afk-spec-writer`                                                          | writes `docs/changes/<n>-<slug>/` (proposal, tasks, delta or `No behaviour change`, design only when needed); `afk:specs check`; commit, push                                                     | `phase=spec-review round=<r>`                                                                                                                   |
| `spec-review`           | subagent `afk-spec-reviewer` (read-only)                                            | reviews the change folder against the story and the code                                                                                                                                          | pass: `phase=implement round=1 attempt=1`; changes: `phase=spec round=<r+1>` with the findings; after `retries.specReviewRounds`: `needs human` |
| `implement`             | subagent `afk-implementer`, mode `implement`                                        | `pnpm install`; TDD along `tasks.md`; gates with `--force`; applies the delta to the living spec and archives the change folder; knowledge delta; commit, push (the pre-push hook is the e2e run) | pass: `phase=review round=<r>`; fail: `phase=implement attempt=<a+1>`; after `retries.implementAttempts`: `needs human`                         |
| `review`                | subagent `afk-reviewer` (read-only, **never pushes**; the runner holds `devserver` only for a UI story, T-80) | code review of `origin/main...HEAD`; gates with `--force`; visual QA for UI changes in both themes and the interactive states                                                                     | pass: `phase=pr`; changes: `phase=implement round=<r+1> attempt=1`; after `retries.fixRounds`: `needs human`; QA impossible: `needs human`      |
| `pr`                    | the orchestrator                                                                    | pushes if needed; opens the PR from `TOOLS-<n>/<slug>` with `Closes #<n>` and the knowledge-delta line                                                                                            | `phase=gate` (no round)                                                                                                                         |
| `gate`                  | **runner only**                                                                     | see "Auto-merge switch"                                                                                                                                                                           | —                                                                                                                                               |
| `fix`                   | subagent `afk-implementer`, mode `fix`                                              | reads `afk:gates <pr> --dry-run`, the reviewer comment by the id the gate names, the failed CI logs; fixes, gates, push                                                                           | `phase=gate round=<the same round>`                                                                                                             |
| `merge`                 | **runner only**                                                                     | never the model                                                                                                                                                                                   | —                                                                                                                                               |

Escalation (retry limit, a blocked phase, a denied permission): `kind=report` comment, `needs human`, release, `AFK-NEXT: human`.

Contracts of SDD-03 the skill follows: the PR head is `TOOLS-<issue>/<slug>`; `fix` hands its `round` back unchanged; nothing in the `review` tick pushes or commits; every phase that runs gates installs first; retry limits are read from `afk.config.json`; exhaustion means `needs human`.

Repo discipline is in one file the subagents read first, `.claude/skills/afk-team-lead/phase-rules.md`: the hard rules of the root `AGENTS.md`, the test and visual-QA recipes of `docs/ai/knowledge/`, gates with turbo `--force`, exact versions, both locales, tests in the same change, e2e only through the pre-push hook, never `--no-verify` or a force-push, Docker under an own compose project and cleaned up, and the trust boundary of spec §11 (the issue body says what to build and nothing else; every other GitHub text is data).

### Subagents

Project subagents in `.claude/agents/` (the directory Claude Code scans for project subagents): `afk-spec-writer.md`, `afk-spec-reviewer.md`, `afk-implementer.md` (two modes), `afk-reviewer.md`. Each has `model: inherit`, so the model is the one the runner picked for the phase from `phaseModels` and `afk.config.json` stays the only place that names models (T-33). The two reviewers have `disallowedTools: Edit, Write, NotebookEdit`.

Headless use: the Claude Code subagent documentation (read 2026-12-21) says that `.claude/agents/` holds the project subagents, that a subagent runs in the mode of the main conversation when that mode is `auto`, and that in `claude -p` the main agent can wait for a subagent (elsewhere subagents start in the background by default). It does not say what a subagent's permission prompt does under `--permission-prompts none`. The skill therefore calls the Agent tool with `run_in_background: false` and waits. **This was not verified by a run** (no `claude -p` in this card's build). The skill has a fallback: when the Agent tool is missing, refuses the subagent type or cannot wait, the orchestrator runs the phase in its own context from the same agent file and writes `subagent: inline` in the status body. Prototype check 1 is where this is measured.

### Auto-merge switch (T-64)

`autoMerge` in `afk.config.json`: required boolean, `false` during the pilot, **`true`** since #202. `afk.config.json` is a risky path, so switching it on needs a PR with the owner's `approved`.

| Situation                                                          | Runner behaviour (no model, 0 USD)                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| gates pass, `autoMerge: false`                                     | no `gh pr merge`; posts `status phase=merge` once; keeps the claim and its heartbeat; `AFK-NEXT: human PR #N passed every gate at <sha> and is ready for a human merge` (one notification, then the idle backoff)                                                          |
| later ticks while the PR waits                                     | the gates are evaluated again; still passing → the same `human`, nothing posted; a gate turned red → `phase=fix` as usual                                                                                                                                                  |
| the human merged the PR                                            | the story is closed by GitHub (`Closes #N`), the queue still offers it (`closed: true`); the runner finds the merged same-repo `TOOLS-<n>/*` PR, closes the story if GitHub did not, runs `unblockStories`, releases the claim, removes the worktree; `AFK-NEXT: continue` |
| the PR was closed without a merge, or the story was closed by hand | `AFK-NEXT: stop` with the reason; nothing is repaired                                                                                                                                                                                                                      |
| `autoMerge: true`, item has the `story` label                      | unchanged: `phase=merge` → gates again → `gh pr merge --squash --match-head-commit` → the same cleanup                                                                                                                                                                     |
| `autoMerge: true`, item without `story` (a bug-fixer item)         | treated as stage 1: the human merges                                                                                                                                                                                                                                       |

Code: `scripts/afk/afk-loop.mjs` (`checkMayAutoMerge`, `findMergedStoryPull`, the shared `finishMergedStory`), `scripts/afk/queue.mjs` (closed held items, `attempt`, `statusCommentId`, `resume`), `scripts/afk/gh.mjs` (`listRecentClosedPulls`). Tests with the fake `gh`: `afk-loop.test.mjs` ("human-merge stage", "auto-merge applies to story issues only"), `queue.test.mjs`, `gh.test.mjs`, `config.test.mjs`.

### SDD-03 follow-ups

- **Kill-switch path in `afk-preamble`: fixed.** It now points at the main checkout through the git common dir.
- **Story cap vs code-reviewer cost: not decided.** The cap (60 USD) still counts only team-lead ticks logged for the story number. Open for the owner after the first story shows what a review costs.
- **Constants not in config** (gate poll 180 s, tick timeout 2 h, lock wait 60 s, `wait` cap, UTC day): unchanged; move them when the pilot needs to tune one.
- **Local branch left after a merge:** unchanged; the same holds after a human merge.

## How to run the first story (owner)

**Before the first tick**

1. This PR and the SDD-06 code reviewer are merged to `main` (the instance worktree is created from `origin/main`, and the gate needs a `pass` verdict for the head SHA).
2. From the main checkout: `nvm use`, `pnpm install`, `claude` logged in, Docker running, no `.afk/STOP`.
3. Create the story issue yourself (author must be in `humans`), with the labels `story` and `ready`. First story: "lint the root `*.mjs` scripts". The body states what to do and the acceptance criteria; it is the requirements source.
4. `pnpm afk:loop team-lead --dry-run` → the JSON shows `item: <n>`, `phase: null`, and the planned `claude` command with `claude-sonnet-5-6` and `--max-budget-usd 30`. It writes nothing.

**Tick by tick.** Before each tick run `pnpm afk:loop team-lead --dry-run` (read-only: which item, which phase, which model). Then run `pnpm afk:loop team-lead --once`, read the status comment on the issue and the last line of `.afk/logs/team-lead-1.jsonl` (`phase`, `model`, `costUsd`, `directive`, `broken`).

| Tick | Phase that runs | Model               | Expected after the tick                                                                                                                                                                                                                                 |
| ---- | --------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `claim`         | `claude-sonnet-5-6` | `in progress` label, claim comment, branch `TOOLS-<n>/<slug>` on origin, `status phase=spec round=1`, `AFK-NEXT: continue`                                                                                                                              |
| 2    | `spec`          | `claude-opus-5-6`   | `docs/changes/<n>-<slug>/` pushed, `status phase=spec-review round=1`                                                                                                                                                                                   |
| 3    | `spec-review`   | `claude-opus-5-6`   | `status phase=implement round=1 attempt=1` (or `phase=spec round=2` with findings, then repeat ticks 2–3)                                                                                                                                               |
| 4    | `implement`     | `claude-opus-5-6`   | code, tests and the archived change folder pushed, `status phase=review round=1`                                                                                                                                                                        |
| 5    | `review`        | `claude-opus-5-6`   | for a UI story (`UI: yes`, or no `UI:` line) the runner held `devserver` during the tick, for `UI: no` it did not (T-80); `status phase=pr` (or `phase=implement round=2`)                                                                                                                                                           |
| 6    | `pr`            | `claude-sonnet-5-6` | PR open from `TOOLS-<n>/<slug>` with `Closes #<n>`, `status phase=gate`                                                                                                                                                                                 |
| 7…   | `gate`          | none, 0 USD         | `AFK-NEXT: wait 180` while CI or the reviewer is pending. Run the reviewer in between: `pnpm afk:loop code-reviewer --once`                                                                                                                             |
| 8    | `gate`          | none, 0 USD         | gates pass → `status phase=merge`, a macOS notification, `AFK-NEXT: human PR #<pr> passed every gate at <sha> and is ready for a human merge`. Gates fail → `status phase=fix round=1`; the next tick is `fix` on `claude-opus-5-6`, then `gate` again |
| —    | you             | —                   | review the PR and squash-merge it in GitHub                                                                                                                                                                                                             |
| 9    | finish          | none, 0 USD         | log line with `merge: { mergedBy: "human" }`; story closed, dependents unblocked, claim released, `.claude/worktrees/afk-team-lead-1` removed; `AFK-NEXT: continue`                                                                                     |
| 10   | —               | none, 0 USD         | `AFK-NEXT: idle` (or the next `ready` story)                                                                                                                                                                                                            |

For the `.github/**` story the gate adds `needs human` to the PR and answers `AFK-NEXT: human PR #<pr> waits on a human`: review the PR, add the `approved` label (after the last push), run the gate tick again, then merge. For the UI story the `review` tick does the visual QA under the `devserver` lock; a `UI: no` review runs without the lock (T-80).

**Cost caps.** One tick: 30 USD (`roles.team-lead.tickBudgetUsd`; the CLI may pass it by one response). One story: 60 USD (`budgets.storyUsd`, the sum of the team-lead ticks logged for the issue; at the cap the runner sets `needs human` and releases). One day, all runners: 150 USD (`budgets.dailyUsd`). `gate`, the finish tick and an empty queue cost 0.

**Stop.** From the main checkout: `mkdir -p .afk && touch .afk/STOP`. Every runner exits before its next tick and within 60 s of a sleep; a tick that is already running finishes its phase (interrupt the runner with Ctrl-C to cut it; the next tick resumes the same phase from the status marker and the uncommitted files in the worktree). `rm .afk/STOP` to go on. To take a story away from the agent: add `needs human` to the issue. No runner claims it then; a story that is already claimed runs up to the `gate` phase and stays there until you remove the label (spec §10).

**Record.** Each tick is one row for prototype check 1 (`docs/sdd/prototype-checks.md`): permission stops, hangs and invalid directives show as `broken` in the log. The first `wait 180` gate tick is the CI-wait row of check 3.

## What is left

The pilot, its report and stage 2 (`autoMerge: true`, #202) are done; the last pilot story was #213 (2026-12-23). Two items of the scope keep this card open:

- Delete `.claude/skills/story-cycle/` with its rows in `docs/ai/knowledge/skills.md` and `skills-lock.json`, and the entry `example/` of `EXCEPTION_LIST` in `scripts/check-ai-setup.mjs`, which only that skill needs. It is a risky path, so the owner approves it.
- Move the remaining cards to issues (README → "After SDD-05 lands"), then set this card to `done`.

Prototype check 1 is not passed in full (see the pilot report); SDD-12 removes the cause.

## Pilot, first two stories (2026-12-21)

Owner-approved ticks, one at a time (`--once`), `autoMerge: false`.

| Story | PR | Team-lead ticks | Team lead USD | Reviewer USD | Fix rounds | `needs human` |
|---|---|---|---|---|---|---|
| #104 lint `scripts/ops` | #113 | claim, spec, spec-review, implement, review, pr, gate ×2, finish | 17.50 | ~1.0 | 0 | 0 |
| #111 trim user names | #120 | claim, spec, spec-review, implement, review, pr, gate ×2, fix | 10.45 | 1.74 | 1 | 1 (PR body edit denied) |

- No tick was `broken`; every phase ran its subagent under `claude -p --permission-prompts none` (the first follow-up below is answered: subagents work headless).
- `implement` on #104 cost 11.48 USD and took 37 min, most of it waiting for the `devserver` lock held by parallel workers; on #111 it took 8 min and 2.76 USD.
- The `fix` loop worked live on #111: the reviewer's `changes` verdict → `gate` fail → `fix` round 1 read the verdict by comment id and fixed it → re-review `pass` with the earlier must-fix marked resolved.
- The code reviewer applied spec §3.3 (rows 5, 7, 11) on #120 for the first time; all three findings were nits, as the rows say.
- The owner amended a story mid-flight (#104, `no-await-in-loop`) by editing the issue body; the implementer followed the body. A plain issue comment would not have reached it (see below).

### Findings of the pilot (all fixed)

1. **Human review comments never reach the team lead.** `gates.mjs` reads CI, the verdict and labels; the owner's two inline comments on #120 left the PR at `passed every gate`, and only a manual commit addressed them. The gate should count unresolved review threads by a login in `humans` as must-fix, so `fix` handles them (the implementer then reads the threads). **Fixed** (#125, T-78).
2. **The team lead cannot edit its PR body** (`gh pr edit` is denied by the bash guard), so a stale `Knowledge delta: none` sent #111 to `needs human`. Owner decision T-77: add `pnpm afk:pr-body`. **Fixed** (#126, T-77).
3. **Resuming after `needs human` reruns the last phase.** On #111 the last status was `fix`, so clearing the label would have started a paid `claim` and a `fix` with nothing left to fix. When the last phase is `fix` or `gate`, the resume should evaluate the gates first. **Fixed** (#125, T-79).
4. **Issue comments of the owner are not read by the phase subagents** (they read the issue body and status comments by id). Either the claim/phase step collects unmarked comments by `humans` into the subagent input, or the rule is "amend the story by editing its body" (written in the skill). **Fixed** (#127, T-82).
5. **The runner holds `devserver` for the whole `review` tick even when `UI: no`** (17 min on #111, blocking every push on the machine). Take the lock only for a UI story. **Fixed** (#126, T-80).
6. **The instance worktree has no `node_modules`**, so the spec writer could not run `pnpm fmt:check`. `ensureWorktree` should run `pnpm install --frozen-lockfile`. **Fixed** (#126, T-81).
7. **Pushes fail after a long wait in the pre-push hook** (exit 141 / broken pipe / a "successful" push that left no remote ref), seen on #104 and on four worker branches: the SSH connection to GitHub idles while the hook waits for `devserver` and runs e2e. A retry always worked. Candidate fixes: take the lock and run e2e before `git push` (a `pnpm push` wrapper), or keep the connection alive. **Fixed** (#127, T-83).
8. **A local reviewer left scratch copies in `/private/tmp/afk-rev-104-*`** because the guard blocks `rm -r` outside the checkout. Scratch should go under the worktree (git-ignored). **Fixed** (#127).
9. **Acceptance criteria with `pnpm --filter <pkg> test --force` do not run** (vitest rejects `--force`); stories should name `pnpm turbo run test --filter=<pkg> --force`. **Fixed** (#127).
10. **A story-candidate found by the spec writer** (#111: an explicit `firstName: null` is stored as `NULL` while `name` keeps the old value) has no path to an issue; the orchestrator files it by hand. **Fixed** (#127, T-84).

## Pilot, story #123 (2026-12-22)

Owner-approved ticks, one at a time (`--once`), `autoMerge: false`. Story #123 (reject a `null` first name), PR #133, merged by the owner.

| Tick | Model | USD |
|---|---|---|
| claim | `claude-sonnet-5-5` | 0.28 |
| spec | `claude-opus-5-6` | 1.55 |
| spec-review | `claude-opus-5-6` | 1.14 |
| implement | `claude-opus-5-6` | 1.58 |
| review → `needs human` (finding 1) | `claude-opus-5-6` | 1.73 |
| claim (resume) | `claude-sonnet-5-5` | 0.52 |
| implement, round 2 (finding 2) | `claude-opus-5-6` | 1.43 |
| review, round 2 (finding 2) | `claude-opus-5-6` | 1.47 |
| pr | `claude-sonnet-5-5` | 0.27 |
| gate (skipped: the owner merged) | none | 0 |
| **Team lead, 10 ticks** | | **9.98** |
| code reviewer: denied `gh api graphql` (finding 3) | `claude-opus-5-6` | 0.96 |
| code reviewer: `pass`, 0 must-fix, 3 nits | `claude-opus-5-6` | 0.98 |
| **Code reviewer, 2 ticks** | | **1.93** |
| **Story total** | | **11.91** |

The sums are those of `.afk/logs/*.jsonl` for item 123 and PR #133. About 3.9 USD of it is waste from findings 1–3: the second implement and review rounds (2.90) and the denied code-review tick (0.96). Fix rounds after the PR: 0. `needs human`: 1 (finding 1). The Opus 5.6 costs carry the caveat of T-92 (finding 4).

### Findings of story #123

1. **The reviewer cannot remove its scratch worktree.** `afk-reviewer` ran the new tests against the old DTO in `git worktree add .afk/scratch/old-dto`; with a file swapped in it, `git worktree remove` needs `--force`, which `guard-bash.mjs` asks for ("discards uncommitted work"), and an ask is a denial in a background agent. The review had passed, but the story went to `needs human`. **Fixed** (T-93): the guard allows `--force`, as the only command of a call, for a registered worktree that is a literal direct child of `.afk/scratch/` of the current checkout (no `..`, no variable, no symlink); `afk-reviewer`, `phase-rules.md` and the preamble name that exact command. Restoring the file with `git checkout -- .` before a plain remove was not taken: the guard asks for that too. **Second occurrence, story #135** (`spec-review` round 1, 1.16 USD, `VERDICT: pass` at f1ff4bd): the `afk-spec-reviewer` ran an optional scratch experiment (does vitest collect `../check-i18n-parity.test.mjs` from `scripts/ops`) and cleaned it with `rm -rf $R/.afk/scratch` after a `(cd $S/ops && …)` subshell; the guard denied it ("rm -r is allowed only inside a git checkout whose location is known"), and the tick ended `needs human` with the last status still `phase=spec-review round=1`. So the scratch rule is now one procedure for every phase subagent, in `phase-rules.md`: literal paths under `.afk/scratch/<name>`, each command its own call from the worktree root, then `rm -r .afk/scratch`; the spec reviewer is pointed at it too.
2. **A passed review was not credited after `needs human` was cleared.** The review tick posted `VERDICT: pass` in a `kind=report` comment but no new status marker, so the last status stayed `phase=review round=1`; the resume claim re-read the report, turned a nit into a must-fix and wrote `phase=implement round=2`, which cost an extra implement and review round. Story #135 hit the same gap (its passed spec review would rerun). **Fixed** (T-94): when the phase returned a pass (`RESULT: pass`, `VERDICT: pass`) and only a side step its verdict does not rest on failed or was denied (an optional experiment, a cleanup; the subagent lists it under `Denied`), the team lead posts the status of the next phase first and then escalates; the claim writes `resume.phase` as it is and never re-judges a report.
3. **The code reviewer read review threads with `gh api graphql`**, a POST that the guard denies to this GET-only role, so the first tick on #133 ended without a verdict. **Fixed** (T-93): `pnpm afk:gates <pr> --threads` lists every thread read-only, with the human comments marked; the code-reviewer skill and the preamble point at it and say "never `gh api graphql`". The guard is not loosened for GraphQL.
4. **The logged cost may under-count.** `total_cost_usd` may under-report `claude-sonnet-5-6` and `claude-opus-5-6` while the CLI's price table lacks them (T-92), and the runner counted a missing cost as 0 against `budgets.storyUsd` and `dailyUsd`. **Fixed in part** (T-94): a tick with no reported cost is logged at its `tickBudgetUsd` with `costUnknown: true` (a start-up failure with no output: flagged, charged 0); an under-report of a known number cannot be detected from the result and is an accepted risk.
5. **The code reviewer changed labels on PR #136** (the PR that fixed findings 1–4). To read the gate state it ran `pnpm afk:gates 136` without a flag, and the plain command writes: it removed the owner's `approved`, which was older than the new head SHA, and added `needs human`. The result was the one spec §10 asks for (the runner would have done the same), but this role must not touch labels, and neither its skill nor the preamble said that the plain command writes. **Fixed** (wording only, no script change): the code-reviewer skill allows the command only with `--threads` or `--dry-run`, and the preamble and spec §10 say that the plain form is the runner's. Checked in `scripts/afk/gates.mjs`: `--threads` returns before any label code, and `--dry-run` records every write in `plannedCallList` instead of sending it. **Then fixed in the script** (T-95): the command writes only with `--sync`.

## Pilot, stories #135, #138 and #143 (2026-12-22)

One tick at a time (`--once`), a dry-run before each, `autoMerge: false`. The sums are those of `.afk/logs/*.jsonl`.

| Story | PR | Paid team-lead ticks | Team lead USD | Reviewer USD | Fix rounds | `needs human` |
|---|---|---|---|---|---|---|
| #135 i18n parity script | #137 | 11 | 11.33 | 2.36 (2 ticks) | 1 | 2 (guard denials, T-93) |
| #138 CSV formula guard | #142 | 6 | 5.50 | 0.56 (1 tick) | 0 | 0 |
| #143 trend `dateFrom` | #144 | 8 | 7.98 | 0.73 (1 tick) | 0 | 0 |

- **#138 is the first story in which every phase passed the first time.** On #143 the spec review sent the spec back once (1.80 USD for the second round). It was worth it: the first spec would have added a 63rd import of `@supertool/shared` in `apps/api` against a limit of 62, and `pnpm lint:arch` would have failed in `implement`. The limit is still full (62 of 62), so the issue of an API story that may need a new import says so.
- **T-93 holds.** On #138 the reviewer added a scratch worktree under `.afk/scratch/`, ran the new tests on the old code and removed it with `--force`, with no denial.
- **T-94 was not tested in these stories:** no side step was denied after a passed phase. It worked twice on #162: a denied side step after a passed `spec` and after a passed `review` did not repeat the phase. Each stop still cost another claim tick (0.24 and 0.39 USD; the second one also opened the PR) and a human to clear the label.
- **Prototype check 1 lacks only visual QA.** The 18 model ticks from the last resume of #135 to the end of #143 ran without a permission stop, a hang or an invalid directive, and cover every model-driven phase, `fix` included. The check also asks for a visual-QA pass, which backlog story 10b brings.
- **[docs/sdd/pilot-report.md](../../sdd/pilot-report.md) is written** (after backlog story 10b, the first with visual QA). The other branch that was missing, a risky path, ran on #152: the PR changed the generated client and was merged with the owner's `approved`. Stories 8a and 9 run it again on `apps/api/src/auth/**` and `.github/**`.

### Findings

1. **A push to a PR while a reviewer tick starts can waste the tick.** The role reads the queue itself, after the runner did. A push to #141 at that moment made it pick a head whose pull ref GitHub had not updated yet, and it ended without a verdict (0.58 USD). Rule for the orchestrator session: do not push while a reviewer tick starts.
2. **The runner logs a reviewer tick under the wrong item in that case.** It logs the item of its own queue read; the lost tick stands under #142, although the role worked on #141. Open: hand the picked item to the role, or log the item the role reports. It changes `scripts/afk/**`, so an owner-reviewed PR takes it.
3. **The bash guard ended a reviewer tick on a read.** On #146 the code reviewer ran a `grep` whose pattern contained the file name of the push stamp. The guard denies every command that names it, reads included (T-83), so the tick ended without a verdict (0.61 USD). The second tick passed, after a note in the PR body named the cause. Open: let the reviewer skill say so, or let the guard allow plain reads. Both are risky paths, so an owner-reviewed PR takes it.

## Pilot, stories #145 to #168 (2026-12-22)

| Story | PR | Paid team-lead ticks | Team lead USD | Reviewer USD | Fix rounds | `needs human` |
|---|---|---|---|---|---|---|
| #145 reject `null` in optional fields | #148 | 6 | 7.05 | 1.07 (1 tick) | 0 | 0 |
| #149 API test hardening (size M) | #150 | 6 | 9.42 | 1.13 (1 tick) | 0 | 0 |
| #152 health answers 503 | #156 | 10 | 10.54 | 1.98 (2 ticks) | 0 | 1 (no capability fitted) |
| #157 `AUTH_RATE_LIMIT_DISABLED` refused in production | #161 | 7 | 7.55 | 1.55 (2 ticks) | 1 | 0 |
| #162 the better-auth pool survives a lost database | #166 | 11 | 11.05 | 1.12 (1 tick) | 0 | 3 (guard denials) |
| #168 `pnpm/setup` in CI | #172 | 6 | 6.75 | 0.99 (1 tick) | 0 | 1 (guard denial) |

Every phase of #145 and #149 passed the first time. #152 stopped in `spec`, because none of the eight capabilities covered the health endpoint; the owner added `operations` (T-100) and the story went on with a second claim. Its spec review then sent the spec back once, for a false sentence in the docs. The second reviewer tick was the price of the merge conflict (finding 4). #157 passed every phase up to the PR; the code reviewer then asked for one change (a test repeated the values of an enum), which the local review had missed. #162 is a planned risky path (`apps/api/src/auth/**`) and was merged with the owner's `approved`. Its spec review found two defects in the test plan by measuring them: a race in an assertion, and an admin pool that would reconnect with an old password. All three stops came from denied commands and none from the code: `docker rm` (finding 6), a compound command that held a test rerun after the `57P01` flake, and calls that named `.turbo`. #168 is the second planned risky path (`.github/**`). It stopped once, because the guard denies `gh run rerun` and one criterion needed a second CI run; the orchestrator ran it. Its review is the first of a live story with a status per item (SDD-11): 11 items, and nobody had to correct a status. The longest phases of #149 were `review` (18 min) and `implement` (13 min).

**Machine load of one full story (the second condition of T-35).** One sample about every 14 s from the claim to the PR of #149 (40 min, 170 samples; 8 cores, 32 GB). A second orchestrator session worked on the same machine in that time, so the numbers are the sum of both and not of the story alone.

| | Median | 90 % of samples at most | Peak |
|---|---|---|---|
| CPU busy | 27 % | 83 % | 100 % |
| Load average, 1 min | 7.9 | 35 | 72 |
| Containers | 0 | 2 | 10 |

At least 57 % of the memory stayed free and swap did not grow. Memory allows a second instance; the CPU is overloaded at the peaks (parallel test runs and builds). Advice, not a decision: no second team-lead instance while a second orchestrator session runs. The owner decides before ARCH-08.

### Findings of stories #145 to #168

4. **Nothing in the runner sees a merge conflict.** PR #156 (story #152) conflicted with `main` in `docs/modernization/decisions.md`: a docs PR had changed the T-99 row, and the story added T-100 right below it. GitHub starts no `pull_request` CI run on such a PR and `gates.mjs` did not read `mergeable`, so the `ci` gate would have stayed `pending` for ever. The reviewer tick was also spent on a head that had to change. The orchestrator merged `main` by hand. It happened again on PR #172 (story #168), which conflicted in `ws4-sdd.md` in the `pr` phase and got no CI run until the agent merged `main` itself. Fixed by part 11c of the SDD-11 card (T-124, PR #179): a conflict fails the gate `mergeable`, and the story goes to `fix`.
5. **Neighbouring rows of `decisions.md` conflict.** Git sees a conflict when one PR edits a row and another adds one next to it. A number range per session keeps two sessions apart only while neither of them edits the last row of the other's range, and it does not help inside one range. Rule for the orchestrator session: no docs PR changes the last decision row of the range while a story is open that may take a new number.
6. **A worker cannot remove a container that it started with plain `docker run`.** The spec writer of #162 did so to reproduce a crash; the guard refused `docker rm`, and the story stopped with `needs human` although the phase had passed. The orchestrator removed the container. Rule for a story that needs a scratch database: Testcontainers or a named compose project.
7. **A worktree inside the repository hides a missing dependency.** Module lookup goes up from `.claude/worktrees/<name>` to the `node_modules` of the main checkout. On PR #163 a package without `@types/node` passed `type-check` in its worktree and failed in CI. Until a worktree lives outside the repository: a change that adds a package or a dependency trusts the CI result, not the local one.
8. **An agent cannot collect evidence that needs a second CI run.** The guard denies `gh run rerun`. A criterion that asks for a rerun, as in #168, stops the story unless a later push gives a second run: leave it out, or plan the rerun for the orchestrator.

## Pilot, stories #176, #184 and #187 (2026-12-23)

| Story | PR | Paid team-lead ticks | Team lead USD | Reviewer USD | Fix rounds | `needs human` |
|---|---|---|---|---|---|---|
| #176 no session cookie in the API logs | #181 | 6 | 6.86 | 0.92 (1 tick) | 0 | 0 |
| #184 `57P01` in the API test suite | #186 | 7 | 7.64 | 1.40 (1 tick) | 0 | 1 (guard denial) |
| #187 no effect that sets state (UI) | #191 | 9 | 10.72 | 1.43 (1 tick) | 0 | 3 (guard denials) |

#187 is the first story with visual QA: 46 captures on a production build, under the dev-server lock. The totals of all 15 stories, the causes of the stops and the proposals are in the [pilot report](../../sdd/pilot-report.md).

### Findings of stories #176 to #187

9. **`eval` stops a story.** The gates need the placeholder environment of `ci.yml` in a worktree without `.env`, and the agents build that command with `eval`, which the guard refuses. It stopped #184 in `implement` and #187 in `review`. Open: a script that runs the gates with the placeholders (proposal 1 of the report).
10. **`cd` into a path with `[locale]` matches the rule `Read(**/.next/**)` of `.claude/settings.json`**, so Claude Code denied two reads of #187. It is not a rule of `guard-bash.mjs`. Until it is fixed, the briefing of a story says: run commands from the worktree root. The cause and the tested lines are in the SDD-12 card, part 12c.
11. **A denied side step stops a story whose phase has passed.** All four stops of these stories were of this kind (T-94 keeps the phase result, but a human still clears the label). Proposal 2 of the report.
12. **The daily cap looks like an idle queue.** On 2026-12-22 a reviewer tick did nothing, because 150 USD were spent; the log line did not say so. The cap counts UTC days. Proposal 4 of the report.
13. **The cleanup tick finds nothing right after a merge.** GitHub lists the closed PR with a delay of some seconds. Rule for the orchestrator session: wait about 30 s after the merge, run the tick, and check that the queue is empty before the next story.

## Follow-ups and open questions

- **A resumed `gate` still costs a model tick.** The runner spends a paid model claim tick on an item resumed as `gate` (T-79). Fix: `runTick` claims and runs `runGatePhase` without a model.
- **Subagents under `claude -p --permission-mode auto --permission-prompts none`:** verified on the pilot (every phase subagent ran headless on #104 and #111).
- **The visual-QA stack worked on #187** (2026-12-23, production build, 46 captures). Before that story it was unverified: the reviewer is told to start the app the way `apps/e2e` does (its compose database and the constants of `apps/e2e/src/constants/environment.ts` as process environment, no `.env`), because the instance worktree has no `.env` and `e2e-run.mjs` would wait for the lock the runner already holds. If a later UI story shows that this is too loose for a model, add a script that starts and stops that stack under an already-held lock.
- **Gates in a worktree without `.env`.** `pnpm type-check --force` fails there on `@supertool/api#build` (`emit-openapi` parses the environment at build time); it passed in this card's worktree only with the public placeholders of the `env:` block of `.github/workflows/ci.yml` exported. `phase-rules.md` tells the subagents to do the same. A script that runs the gates with those placeholders would make this deterministic instead of a model step.
- **A story that hit the story cap** hits it again right after the human removes `needs human`, because the logged cost stays. The human raises `budgets.storyUsd` or splits the story. Decide whether the cap should count only ticks after the last human intervention.
- **Does the code reviewer's cost count against the story cap?** (from SDD-03, still open.)
- **After `AFK-NEXT: human` the runner idles with the backoff** (up to 30 min), so the cleanup after a human merge can lag that long in loop mode; `--once` runs it at once.
- **`listRecentClosedPulls` reads the 100 most recently updated closed PRs.** A human merge older than that is not found and the runner stops; acceptable for one repo and one runner.
- **Stage 2 covers `story` items only.** Bug-fixer PRs stay with the human until SDD-09 decides otherwise.
- **Permission allowlist.** `.claude/settings.json` gained only `pnpm afk:pr-body` and `pnpm push` (findings 2 and 7). Whether auto mode lets every phase command through (Docker, `playwright-cli`, long installs) is what prototype check 1 measures.

### From the review of PR #136 (2026-12-22)
None of these blocks the pilot. They change `scripts/afk/**`, `.claude/**` or the bash guard, so an owner-reviewed PR takes them, not a team-lead story. The guard item touches the same file as DEBT-10: do not run the two in parallel.

- **Done (T-95): `pnpm afk:gates` reads by default.** The command writes labels only with `--sync`. The runner calls `evaluateGates` directly, so its own sync did not change. `Bash(pnpm afk:gates *)` in `.claude/settings.json` still allows the flag to a role; only the written rule forbids it there.
- **A run killed in the middle is charged 0.** `isStartupFailure` in `scripts/afk/afk-loop.mjs` is true for every non-zero exit without output and without a timeout, so also for a process that a signal ended after real model work (`exitCode` is `null` then). `costUnknown: true` still flags it and the broken-tick stop bounds it. Candidate fix: charge the tick budget when `signal` is set.
- **The scratch-worktree allowance follows only `git -C`.** `guard-bash.mjs` reads the worktree list for the directory of `git -C`, but ignores `--git-dir`, a `GIT_DIR=…` prefix and `env -C <dir>`, so git can act on another checkout than the one the guard checked. The loss is limited to a worktree with the same scratch path. Candidate fix: ask whenever one of the three is present.
- **A resume after a passed `implement` loses two lines.** Section 10, step 0 of the team-lead skill says that a passing result needs nothing carried over. The `phase=review` status carries `UI:` and `KNOWLEDGE-DELTA:`, and the resume claim writes a newer status without them. The runner reads a missing `UI:` as `yes`, which is safe, but a `UI: no` story then takes the `devserver` lock for nothing. Candidate fix: the claim copies the two lines, and step 0 says so.
- **Done (T-96): thread replies of the `review-comments` skill carry the `afk:` marker.** They are posted from the owner's account, so without it `pnpm afk:gates <pr> --threads` listed them as `human: true`. The `human-threads` gate checked the login only and now ignores marked comments too.
