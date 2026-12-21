# Tick analytics — 2026-12-21

Raw data of every afk tick run on 2026-12-21, copied from the git-ignored runner logs (`.afk/logs/*.jsonl`) so the numbers survive the machine. Source of truth for the per-tick costs quoted in SDD-05 ("Pilot, first two stories") and SDD-06 ("Live checks"). The future analytics of card [AI-10](../modernization/tasks/AI-10-ai-usage-analytics.md) replaces this hand-made copy.

All ticks were started one at a time by the orchestrator with the owner's approval (`pnpm afk:loop <role> --once`); times are UTC; cost is `total_cost_usd` of `claude -p`; duration includes waiting for the `devserver` machine lock. One dry-run review tick (0.74 USD, PR #103) ran outside the runner and is not in the log.

## Totals by role, phase and model

| Role | Phase | Model | Ticks | USD | Minutes |
|---|---|---|---|---|---|
| code reviewer | review | `claude-opus-5-5` | 18 | 13.06 | 22.2 |
| team lead | claim | `claude-sonnet-5-5` | 2 | 0.49 | 1.3 |
| team lead | spec | `claude-fable-5-2` | 2 | 5.42 | 6.1 |
| team lead | spec-review | `claude-opus-5-5` | 2 | 1.93 | 2.7 |
| team lead | implement | `claude-fable-5-2` | 2 | 14.23 | 44.5 |
| team lead | review | `claude-opus-5-5` | 2 | 3.49 | 20.7 |
| team lead | pr | `claude-sonnet-5-5` | 2 | 0.47 | 1.2 |
| team lead | fix | `claude-fable-5-2` | 1 | 1.92 | 6.3 |
| team lead | gate / finish (script only) | — | 5 | 0 | 0.9 |
| **all** | | | **36** | **41.01** | |

## Per story

| Story | PR | Team lead USD | Reviewer USD (ticks on the story PR) | Wall time, claim → merge-ready |
|---|---|---|---|---|
| #104 lint `scripts/ops` | #113 | 17.50 | 1.01 | ~1 h 35 min (implement waited ~25 min for the lock) |
| #111 trim user names | #120 | 10.45 | 1.75 | ~1 h (review held the lock for 17.6 min) |

## Observations

- **`claude-fable-5-2` is the expensive half.** spec, implement and fix (5 ticks) cost 21.57 USD, 63 % of the team lead's 27.95 USD; one implement tick on a lint-only story cost 11.48 USD. The review-type phases on `claude-opus-5-5` cost 0.3–1.8 USD per tick and their quality was high (two real must-fixes nobody else caught). Running the writing phases on Opus is the first experiment of AI-10.
- **Lock waits dominate wall time, not tokens.** The team lead's review phase holds `devserver` for the whole tick even for `UI: no` stories (SDD-05 finding 5).
- **Reviewer cost is flat:** 0.27–1.03 USD per tick regardless of PR size (65 to 160 files).

## Every tick

| Time | Role | Item | Phase | Model | USD | Min | Directive |
|---|---|---|---|---|---|---|---|
| 11:33 | code-reviewer | #103 | review | claude-opus-5-5 | 0.71 | 1.1 | `AFK-NEXT: continue` |
| 11:33 | team-lead | #104 | claim | claude-sonnet-5-5 | 0.23 | 0.7 | `AFK-NEXT: continue` |
| 11:35 | team-lead | #104 | spec | claude-fable-5-2 | 2.78 | 3.4 | `AFK-NEXT: continue` |
| 11:37 | code-reviewer | #103 | review | claude-opus-5-5 | 0.75 | 0.9 | `AFK-NEXT: continue` |
| 11:39 | team-lead | #104 | spec-review | claude-opus-5-5 | 0.97 | 1.4 | `AFK-NEXT: continue` |
| 11:42 | team-lead | #104 | implement | claude-fable-5-2 | 11.48 | 36.8 | `AFK-NEXT: continue` |
| 11:43 | code-reviewer | #103 | review | claude-opus-5-5 | 0.34 | 0.8 | `AFK-NEXT: continue` |
| 11:44 | code-reviewer | #105 | review | claude-opus-5-5 | 0.62 | 1.2 | `AFK-NEXT: continue` |
| 11:47 | code-reviewer | #106 | review | claude-opus-5-5 | 0.71 | 1.5 | `AFK-NEXT: continue` |
| 12:22 | team-lead | #104 | review | claude-opus-5-5 | 1.80 | 3.1 | `AFK-NEXT: continue` |
| 12:26 | team-lead | #104 | pr | claude-sonnet-5-5 | 0.24 | 0.6 | `AFK-NEXT: continue` |
| 12:28 | code-reviewer | #106 | review | claude-opus-5-5 | 0.74 | 1.1 | `AFK-NEXT: continue` |
| 12:29 | code-reviewer | #107 | review | claude-opus-5-5 | 0.88 | 1.8 | `AFK-NEXT: continue` |
| 12:31 | code-reviewer | #108 | review | claude-opus-5-5 | 0.92 | 1.9 | `AFK-NEXT: continue` |
| 12:33 | code-reviewer | #112 | review | claude-opus-5-5 | 0.82 | 1.7 | `AFK-NEXT: continue` |
| 12:35 | code-reviewer | #106 | review | claude-opus-5-5 | 0.65 | 1.3 | `AFK-NEXT: continue` |
| 13:05 | code-reviewer | #107 | review | claude-opus-5-5 | 0.82 | 0.9 | `AFK-NEXT: continue` |
| 13:06 | code-reviewer | #108 | review | claude-opus-5-5 | 1.03 | 1.4 | `AFK-NEXT: continue` |
| 13:08 | code-reviewer | #113 | review | claude-opus-5-5 | 1.01 | 1.5 | `AFK-NEXT: continue` |
| 13:10 | team-lead | #104 | gate | — | 0.00 | 0.2 | `AFK-NEXT: human PR #113 passed every gate at b57aa6d and is ` |
| 13:14 | team-lead | #104 | merge | — | 0.00 | 0.2 | `AFK-NEXT: continue` |
| 13:16 | team-lead | #111 | claim | claude-sonnet-5-5 | 0.27 | 0.6 | `AFK-NEXT: continue` |
| 13:20 | team-lead | #111 | spec | claude-fable-5-2 | 2.63 | 2.7 | `AFK-NEXT: continue` |
| 13:24 | team-lead | #111 | spec-review | claude-opus-5-5 | 0.96 | 1.3 | `AFK-NEXT: continue` |
| 13:27 | team-lead | #111 | implement | claude-fable-5-2 | 2.76 | 7.7 | `AFK-NEXT: continue` |
| 13:31 | code-reviewer | #108 | review | claude-opus-5-5 | 0.57 | 1.1 | `AFK-NEXT: continue` |
| 13:36 | team-lead | #111 | review | claude-opus-5-5 | 1.69 | 17.6 | `AFK-NEXT: continue` |
| 13:54 | team-lead | #111 | pr | claude-sonnet-5-5 | 0.23 | 0.6 | `AFK-NEXT: continue` |
| 13:56 | code-reviewer | #120 | review | claude-opus-5-5 | 0.85 | 1.2 | `AFK-NEXT: continue` |
| 13:57 | team-lead | #111 | gate | — | 0.00 | 0.1 | `AFK-NEXT: wait 180` |
| 14:03 | team-lead | #111 | gate | — | 0.00 | 0.2 | `AFK-NEXT: human PR #120 passed every gate at b03601a and is ` |
| 14:15 | code-reviewer | #120 | review | claude-opus-5-5 | 0.63 | 1.0 | `AFK-NEXT: continue` |
| 14:16 | team-lead | #111 | merge | — | 0.00 | 0.1 | `AFK-NEXT: continue` |
| 14:18 | team-lead | #111 | fix | claude-fable-5-2 | 1.92 | 6.3 | `AFK-NEXT: human #111: gh pr edit denied; PR #120 body needs ` |
| 14:22 | code-reviewer | #121 | review | claude-opus-5-5 | 0.75 | 1.1 | `AFK-NEXT: continue` |
| 14:33 | code-reviewer | #120 | review | claude-opus-5-5 | 0.27 | 0.7 | `AFK-NEXT: continue` |
