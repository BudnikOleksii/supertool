---
id: SDD-05
title: Team-lead role (story-cycle → issue-driven), piloted on small real stories, then ARCH slices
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
- **Pilot (T-63).** Turn 3–5 small, independent, real tasks into `story` issues: first "lint the root `*.mjs` scripts" (a DEP-02 follow-up; no UI, no risky path), then a `.github/**` task (the risky-path / `approved` branch) and a UI task (visual QA and the dev-server lock). ARCH-08 slices follow once ARCH-07 exists. Run 1 instance. A second instance is allowed only after prototype check 2 passed and the machine load of one full story is measured (T-35).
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

- **T-63 — pilot backlog.** The pilot does not wait for ARCH-08. Its first stories are 3–5 small independent real tasks: "lint the root `*.mjs` scripts" (a DEP-02 follow-up; no UI, no risky path), then a `.github/**` task (the risky-path / `approved` branch), then a UI task (visual QA and the dev-server lock). ARCH slices follow once ARCH-07 exists. **Consequence:** the stories are heterogeneous, so the median cost for prototype check 3 is less representative than it would be on uniform slices; read it as a first measurement, not as the budget for a slice. The skill therefore does not assume a story is an ARCH slice: the Inventory + Mapping in `tasks.md` and the baseline spec as the delta apply only when the story says it is a slice migration.
- **T-64 — auto-merge in two stages; pilot story cap.** Stage 1: the owner merges (`autoMerge: false`). Stage 2: auto-merge is switched on later by a separate owner-approved config PR and applies only to `story` issues handled by the afk runner; every other PR is merged by the owner as today. `budgets.storyUsd` is 60 for the pilot (was 150); `dailyUsd` stays 150.
- The human gate stays: the owner watches the first story tick by tick (`--once`).

## Outcome — build (2026-12-21)

**Status is `in-progress`:** the role, its subagents and the runner changes are built and unit-tested. Nothing was run live: no tick, no `claude -p`, no issue, label or comment. What is left is listed at the end.

### Skill flow

`.claude/skills/afk-team-lead/SKILL.md` runs one phase per tick (T-36). It reads `pnpm afk:queue team-lead --agent <id>`, picks the phase from the item, runs it, posts one `kind=status` marker through `pnpm afk:comment` and ends with `AFK-NEXT:`.

| Phase                   | Runs in                                                                             | What the tick does                                                                                                                                                                                | Status written                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `claim` (item not held) | the orchestrator (`claude-sonnet-5-5`)                                              | `afk:claim claim` (or `takeover` for a stale claim); reads the story; reuses the one remote `TOOLS-<n>/*` branch or creates `TOOLS-<n>/<slug>` from `origin/main` and pushes it                   | `phase=spec round=1`; after a takeover the old phase and round; after `needs human` the `resume.phase` with fresh counters                      |
| `spec`                  | subagent `afk-spec-writer`                                                          | writes `docs/changes/<n>-<slug>/` (proposal, tasks, delta or `No behaviour change`, design only when needed); `afk:specs check`; commit, push                                                     | `phase=spec-review round=<r>`                                                                                                                   |
| `spec-review`           | subagent `afk-spec-reviewer` (read-only)                                            | reviews the change folder against the story and the code                                                                                                                                          | pass: `phase=implement round=1 attempt=1`; changes: `phase=spec round=<r+1>` with the findings; after `retries.specReviewRounds`: `needs human` |
| `implement`             | subagent `afk-implementer`, mode `implement`                                        | `pnpm install`; TDD along `tasks.md`; gates with `--force`; applies the delta to the living spec and archives the change folder; knowledge delta; commit, push (the pre-push hook is the e2e run) | pass: `phase=review round=<r>`; fail: `phase=implement attempt=<a+1>`; after `retries.implementAttempts`: `needs human`                         |
| `review`                | subagent `afk-reviewer` (read-only, **never pushes**; the runner holds `devserver`) | code review of `origin/main...HEAD`; gates with `--force`; visual QA for UI changes in both themes and the interactive states                                                                     | pass: `phase=pr`; changes: `phase=implement round=<r+1> attempt=1`; after `retries.fixRounds`: `needs human`; QA impossible: `needs human`      |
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

`autoMerge` in `afk.config.json`: required boolean, **`false`**. `afk.config.json` is a risky path, so switching it on needs a PR with the owner's `approved`.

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
4. `pnpm afk:loop team-lead --dry-run` → the JSON shows `item: <n>`, `phase: null`, and the planned `claude` command with `claude-sonnet-5-5` and `--max-budget-usd 30`. It writes nothing.

**Tick by tick.** Before each tick run `pnpm afk:loop team-lead --dry-run` (read-only: which item, which phase, which model). Then run `pnpm afk:loop team-lead --once`, read the status comment on the issue and the last line of `.afk/logs/team-lead-1.jsonl` (`phase`, `model`, `costUsd`, `directive`, `broken`).

| Tick | Phase that runs | Model               | Expected after the tick                                                                                                                                                                                                                                 |
| ---- | --------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `claim`         | `claude-sonnet-5-5` | `in progress` label, claim comment, branch `TOOLS-<n>/<slug>` on origin, `status phase=spec round=1`, `AFK-NEXT: continue`                                                                                                                              |
| 2    | `spec`          | `claude-fable-5-2`  | `docs/changes/<n>-<slug>/` pushed, `status phase=spec-review round=1`                                                                                                                                                                                   |
| 3    | `spec-review`   | `claude-opus-5-5`   | `status phase=implement round=1 attempt=1` (or `phase=spec round=2` with findings, then repeat ticks 2–3)                                                                                                                                               |
| 4    | `implement`     | `claude-fable-5-2`  | code, tests and the archived change folder pushed, `status phase=review round=1`                                                                                                                                                                        |
| 5    | `review`        | `claude-opus-5-5`   | the runner held `devserver` during the tick; `status phase=pr` (or `phase=implement round=2`)                                                                                                                                                           |
| 6    | `pr`            | `claude-sonnet-5-5` | PR open from `TOOLS-<n>/<slug>` with `Closes #<n>`, `status phase=gate`                                                                                                                                                                                 |
| 7…   | `gate`          | none, 0 USD         | `AFK-NEXT: wait 180` while CI or the reviewer is pending. Run the reviewer in between: `pnpm afk:loop code-reviewer --once`                                                                                                                             |
| 8    | `gate`          | none, 0 USD         | gates pass → `status phase=merge`, a macOS notification, `AFK-NEXT: human PR #<pr> passed every gate at <sha> and is ready for a human merge`. Gates fail → `status phase=fix round=1`; the next tick is `fix` on `claude-fable-5-2`, then `gate` again |
| —    | you             | —                   | review the PR and squash-merge it in GitHub                                                                                                                                                                                                             |
| 9    | finish          | none, 0 USD         | log line with `merge: { mergedBy: "human" }`; story closed, dependents unblocked, claim released, `.claude/worktrees/afk-team-lead-1` removed; `AFK-NEXT: continue`                                                                                     |
| 10   | —               | none, 0 USD         | `AFK-NEXT: idle` (or the next `ready` story)                                                                                                                                                                                                            |

For the `.github/**` story the gate adds `needs human` to the PR and answers `AFK-NEXT: human PR #<pr> waits on a human`: review the PR, add the `approved` label (after the last push), run the gate tick again, then merge. For the UI story the `review` tick does the visual QA under the `devserver` lock.

**Cost caps.** One tick: 30 USD (`roles.team-lead.tickBudgetUsd`; the CLI may pass it by one response). One story: 60 USD (`budgets.storyUsd`, the sum of the team-lead ticks logged for the issue; at the cap the runner sets `needs human` and releases). One day, all runners: 150 USD (`budgets.dailyUsd`). `gate`, the finish tick and an empty queue cost 0.

**Stop.** From the main checkout: `mkdir -p .afk && touch .afk/STOP`. Every runner exits before its next tick and within 60 s of a sleep; a tick that is already running finishes its phase (interrupt the runner with Ctrl-C to cut it; the next tick resumes the same phase from the status marker and the uncommitted files in the worktree). `rm .afk/STOP` to go on. To take a story away from the agent: add `needs human` to the issue.

**Record.** Each tick is one row for prototype check 1 (`docs/sdd/prototype-checks.md`): permission stops, hangs and invalid directives show as `broken` in the log. The first `wait 180` gate tick is the CI-wait row of check 3.

## What is left

- **Owner:** review and merge this PR (it touches risky paths: `scripts/afk/**`, `afk.config.json`, `.claude/**`); create the pilot issues (T-63); run the first story tick by tick as above.
- **Pilot:** prototype check 1 (10 clean ticks covering every model-driven phase) and the CI-wait and story rows of check 3; 3–5 stories; then `docs/sdd/pilot-report.md` (cost per story, fix rounds, how often `needs human` happens).
- **After the pilot passes:** delete `.claude/skills/story-cycle/`; move the remaining cards to issues (README → "After SDD-05 lands"); set this card to `done`.
- **Stage 2:** a separate owner-approved PR that sets `autoMerge: true`.

## Follow-ups and open questions

- **Subagents under `claude -p --permission-mode auto --permission-prompts none` are assumed from the documentation, not verified.** The first `spec` tick shows it; the inline fallback keeps the tick alive if they do not work.
- **The visual-QA stack is unverified.** The reviewer is told to start the app the way `apps/e2e` does (its compose database and the constants of `apps/e2e/src/constants/environment.ts` as process environment, no `.env`), because the instance worktree has no `.env` and `e2e-run.mjs` would wait for the lock the runner already holds. If the UI story shows this is too loose for a model, add a script that starts and stops that stack under an already-held lock.
- **Gates in a worktree without `.env`.** `pnpm type-check --force` fails there on `@supertool/api#build` (`emit-openapi` parses the environment at build time); it passed in this card's worktree only with the public placeholders of the `env:` block of `.github/workflows/ci.yml` exported. `phase-rules.md` tells the subagents to do the same. A script that runs the gates with those placeholders would make this deterministic instead of a model step.
- **A story that hit the story cap** hits it again right after the human removes `needs human`, because the logged cost stays. The human raises `budgets.storyUsd` or splits the story. Decide whether the cap should count only ticks after the last human intervention.
- **Does the code reviewer's cost count against the story cap?** (from SDD-03, still open.)
- **After `AFK-NEXT: human` the runner idles with the backoff** (up to 30 min), so the cleanup after a human merge can lag that long in loop mode; `--once` runs it at once.
- **`listRecentClosedPulls` reads the 100 most recently updated closed PRs.** A human merge older than that is not found and the runner stops; acceptable for one repo and one runner.
- **Stage 2 covers `story` items only.** Bug-fixer PRs stay with the human until SDD-09 decides otherwise.
- **Permission allowlist.** `.claude/settings.json` was not touched. Whether auto mode lets every phase command through (Docker, `playwright-cli`, long installs) is what prototype check 1 measures.
