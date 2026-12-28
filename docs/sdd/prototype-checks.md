# afk — prototype checks

Three questions have to be answered by running code before the team-lead pilot (SDD-05) is allowed to run unattended. Each has a threshold agreed in SDD-01 and a fallback if the threshold is missed. Results are recorded in this file by the card that runs the check.

## Check 1 — tick stability

**Question.** Does `claude -p "/afk-team-lead <agent-id>"` in auto permission mode reliably finish a full team-lead tick?

- **Run in.** SDD-03.
- **Method.** Run team-lead ticks against real stories until 10 consecutive ticks have passed. Together they must cover every model-driven phase at least once, and must include a Testcontainers test run, a visual-QA pass through playwright-cli, and one long-running subagent.
- **Threshold.** 10 consecutive ticks with no stop caused by a permission prompt, no hang, and a valid `AFK-NEXT:` line as the last line of every tick.
- **Harness.** `pnpm afk:loop team-lead --once` (SDD-03), repeated; every tick appends a line to `.afk/logs/team-lead-<N>.jsonl` whose `broken` field names a missing directive, an error result, a timeout or a crash. Needs the team-lead skill (SDD-05), so the check runs there. The pilot stories are the runs; see [pilot-report.md](pilot-report.md).
- **If missed.** Fix the permission allowlist and repeat. A phase that still fails is run through `/loop` in a session until its cause is removed; the pilot does not go unattended with such a phase.

| Date | Ticks | Phases covered | Permission stops | Hangs | Invalid directives | Result |
|---|---|---|---|---|---|---|
| 2026-12-22 | 48 in a row (#135 to #162) | all: claim, spec, spec-review, implement, review, pr, fix; with Testcontainers runs and long subagents | 0 | 0 | 0 | open: no visual QA in the series |
| 2026-12-23 | 9 (#187, the first UI story) | all but fix; visual QA in `implement` and `review` | 3 | 0 | 0 | not passed: both ticks with visual QA ended with a denied side command |
| 2026-12-24 | 32 in a row (#223, #225, #227, #230, #232) | all but fix; visual QA in two stories, Testcontainers runs and long subagents | 0 | 0 | 0 | open: no `fix` phase in the series |
| 2026-12-24 | 3 (#230, after the owner's decision) | claim, fix | 1 | 0 | 0 | not passed: `fix` finished its work but could not push it, because a `git checkout` of paths was denied. The series starts again |
| 2026-12-28 | 133 in a row (from the resume of #230 on 2026-12-24 at 13:42 UTC to the end of #350: #230 and 21 more stories) | all: claim, spec, spec-review, implement, review, pr, fix (#342, #343, #345); visual QA in the UI stories, Testcontainers runs, and ticks of up to 29 minutes with a subagent | 0 | 0 | 0 | pass |

The last row was counted from the log and from the transcripts of the ticks. In 15 of the 133 ticks a side command was denied, and the tick finished its phase another way. One tick (`spec` of #296) stopped for a product decision of the owner, which is not a permission stop.

## Check 2 — claim reliability

**Question.** How reliable is comment-based claiming when instances race?

- **Run in.** SDD-02.
- **Method.** 50 trials. In each, 3 instances claim the same scratch issue at the same moment. Separately, 5 trials in which an instance takes over a claim whose heartbeat is older than the TTL.
- **Threshold.** Exactly one winner in every trial; 0 double claims; 0 claim comments left behind by losers; 5 of 5 takeovers continue from the existing branch.
- **If missed.** A local file lock in `.afk/locks/claims/` becomes the primary lock, since all runners share one machine. The claim comment stays as the visible trace in GitHub.
- **Harness.** `node scripts/afk/prototype/claim-race.mjs --issue <n> --confirm-live` (SDD-02). It needs a scratch issue titled `[afk-scratch] …` and a branch `TOOLS-<n>/…`, and posts and deletes comments on that issue, so the owner approves each run. First live run on 2026-12-20 against scratch issue #70 (closed afterwards, branch deleted), about 15 minutes. `--fake` runs the same trials against an in-memory `gh` and proves only the tie-break logic.

| Date | Trials | Single winner | Double claims | Orphan comments | Takeovers | Result |
|---|---|---|---|---|---|---|
| 2026-12-20 | 50 | 50 | 0 | 0 | 5 of 5 | pass |

## Check 3 — cost

**Question.** What does one "story to merge" cycle cost, and what does waiting cost?

- **Run in.** SDD-03 for the idle and wait ticks; SDD-05 for full stories.
- **Method.** Read cost from `.afk/logs/*.jsonl`. Measure an idle tick, a tick that waits on CI, and the first three pilot stories of size M.
- **Threshold.**
  - Idle tick and CI-wait tick: 0 USD, because both are script-only.
  - Full cycle: a median of at most 50 USD per size-M story, finished within 3 fix rounds.
- **Harness.** The runner (SDD-03) logs `costUsd` from `total_cost_usd` of the `claude -p` JSON result for model ticks and `0` for the empty-queue, `gate` and `merge` ticks, which never start a model. The live idle tick ran on 2026-12-21 (first row below); the CI-wait tick and the stories came with the SDD-05 pilot.
- **If missed.** Find the phase that takes the budget before adding stories or instances. The 50 USD figure is an estimate made without measurements; record the measured median here and reset the threshold and the config budgets from it.

| Date | Idle tick | CI-wait tick | Story | Size | Cost | Fix rounds | Result |
|---|---|---|---|---|---|---|---|
| 2026-12-21 | 0 USD (`team-lead --once`, empty queue, no model, 4.0 s) | 0 USD (`gate` of #111) | — | — | — | — | pass |
| 2026-12-21 | | | #104 | M | 18.50 USD | 0 | pass |
| 2026-12-22 | | | #149 | M | 10.55 USD | 0 | pass |

There were only two stories of size M. The median of three cannot be higher than 18.50 USD, whatever a third one costs, so the threshold of 50 USD holds. The 13 stories of size S cost 6.06 to 13.69 USD each. The full table is in [pilot-report.md](pilot-report.md).
