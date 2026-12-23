---
id: SDD-12
title: Fewer stops of the team lead (proposals of the pilot report)
workstream: WS4
status: todo
depends_on: [SDD-11]
touches: [.claude/skills/afk-team-lead/, .claude/skills/afk-preamble/, .claude/agents/afk-*.md, .claude/settings.json (owner only), scripts/afk/, afk.config.json, docs/sdd/spec.md]
size: M
human_gate: true
---
## Goal
A story stops for a human only when a human has to decide something.

## Context
- [The pilot report](../../sdd/pilot-report.md), "Proposals": the numbers below are the numbers of that list. The owner finds them valid (2026-12-23).
- 12 of the 13 stops of the first 15 stories were a denied command. In nine of them the phase had already passed.
- Decision T-94: today only a passing result is recorded before such a stop, and the story still waits for a human.

## Scope
Three pull requests, in this order. Each touches `riskyPaths`, so each needs the owner's `approved`.

| Part | Proposals | What |
|---|---|---|
| 12a | 2, 8 | A denied **side step** no longer stops the story once the phase has returned its contract line, whether the result is a pass or `changes`. The status marker records the result, the round and the findings, and names the denied command; the story goes to its next phase. The pull request body lists every such command, so the reviewer and the owner see it. |
| 12b | 4, 5 | The log line of a tick names the daily cap when it is the reason for doing nothing (today only the desktop notification does). `storyUsd` goes from 60 to 30 and `tickBudgetUsd` of the team lead from 30 to 15: the most expensive tick so far cost 11.48 USD, and the next one 4.78. |
| 12c | 1, 3 | One script runs the gates with the placeholder environment of `ci.yml`. Another form of the `Read` deny rules for `.next` and `.turbo`; agents cannot edit `.claude/settings.json`, so the owner applies the tested lines. |

Proposals 6 (`dailyUsd` stays at 150) and 7 (one team-lead instance) keep what is there today: no work.

**What 12a does not change:**
- The guard and the deny rules stay as they are. No agent retries a denied command or looks for another route.
- A denied command that the phase needs (a gate, a push, the pull request) still stops the story.
- No contract line means that the phase is not finished, so it stops as well.

## Acceptance criteria
- 12a: tests or a replay for four cases: a pass with a denied side step, `changes` with a denied side step, a denied gate, and no contract line. The first two go on, the last two stop.
- 12a: a decision in `docs/modernization/decisions.md` that amends T-94, and the same rule in `docs/sdd/spec.md`.
- 12b: a runner test for the message, and the config test with the new numbers.
- 12c: an agent runs the gates in a worktree without `.env` through the script and without `eval`.
- The next five stories have no stop that is only a denied side step.
