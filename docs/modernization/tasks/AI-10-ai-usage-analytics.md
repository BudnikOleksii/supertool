---
id: AI-10
title: Local analytics of AI usage — cost, time, model, skill and phase per tick and per session
workstream: WS1
status: done
issue: 238
depends_on: [SDD-05]
touches: [scripts/afk/, docs/sdd/]
size: M
human_gate: true
---
## Goal
Know what the AI setup costs and where the time goes, per operation, so the setup can be tuned on numbers instead of impressions: which model per phase, which skills and subagents are worth their cost, where ticks wait.

## Context
- Owner request, 2026-12-21: collect usage and cost statistics through hooks; use them to improve the setup. The expected first outcome (move the writing phases off `claude-fable-5-2`) was taken without the experiment when Opus 5.6 came out: T-89 runs `claude-opus-5-6` in every writing and review role.
- T-92 moves the light roles (researcher, bug hunter, team-lead orchestrator) to `claude-sonnet-5-6`. The Claude CLI's price table does not know that model yet (`unrecognized_model`), so `total_cost_usd` of those ticks may be inaccurate; the report must flag it or price it from the token usage.
- Baseline: `docs/sdd/tick-analytics-2026-12-21.md` (36 ticks of the first pilot day, copied by hand from `.afk/logs/*.jsonl`).
- What exists: the runner logs one JSON line per tick (`at`, role, item, phase, model, `costUsd`, `durationMs`, directive, `broken`) to the git-ignored `.afk/logs/`; `claude -p --output-format json` returns `total_cost_usd`, `num_turns`, `duration_ms`, usage per model. Interactive sessions and background subagents of the orchestrator log nothing.
- Hooks in place: `PreToolUse` guard (`scripts/ops/guard-bash.mjs`), `PostToolUse` formatter (`.claude/hooks/format.sh`).
- Hard constraint (root `AGENTS.md`): local-only runtime, **no external telemetry**. Everything stays on the machine; nothing is sent anywhere.

## Scope (to be settled in the grilling)
- **Collect.** Claude Code hooks (for example `PostToolUse`, `SubagentStop`, `Stop` / session end) append JSON lines to a git-ignored local store: session or tick id, role / skill / subagent, model, tool calls by kind, tokens and cost where available, wall time, lock waits. The runner keeps its tick log and links it to the hook records.
- **Report.** A script (`pnpm afk:stats` or similar) that prints cost and time by role, phase, model, skill and story, and the ratio of waiting to working.
- **Keep.** A periodic snapshot of the aggregates in `docs/sdd/` (like the 2026-12-21 file), so the numbers outlive the machine; no raw logs in git.
- **Measure the model map of T-89 and T-92.** Cost, fix rounds and reviewer must-fixes per phase on `claude-opus-5-6` (writing and review) and `claude-sonnet-5-6` (`claim`, `pr` and the light roles), against the Fable / Opus 5.5 baseline of `docs/sdd/tick-analytics-2026-12-21.md`. A change of the map is a new decision in `decisions.md`.

## Questions for the grilling
1. Which events are worth a hook (cost of the hook itself vs. value), and does a hook see cost at all, or only the runner's `claude -p` result?
2. Where the local store lives (repo `.afk/`, or the user's Claude directory), retention, and redaction of prompts and tool input (secrets must never land in it).
3. Whether interactive and orchestrator sessions are measured too, or only afk ticks.
4. The format of the committed snapshots and how often they are taken.
5. Which numbers would justify moving a phase off `claude-opus-5-6` (for example to Sonnet), and after how many stories.

## Acceptance criteria
- Every afk tick and every subagent run of a tick produces a local record with model, cost, duration and the phase or skill; a report script aggregates them.
- No record leaves the machine; no secret or prompt text is stored (a test pins the redaction).
- A committed snapshot replaces the hand-made `tick-analytics-2026-12-21.md` method.
- The report compares the model map of T-89 and T-92 against the 2026-12-21 baseline per phase.

## Outcome (2026-12-28)
The owner answered the five questions (T-159). There is no hook: a hook does not see the cost, and the transcripts of Claude Code do. The runner stores the usage of each paid tick, `pnpm afk:stats` prints it, and the first snapshot is `docs/sdd/tick-analytics-2026-12-28.md`.

- `total_cost_usd` is right for Sonnet 5.6 now: no session has a model without a known price. The report marks one if it comes back.
- Skills are not measured apart. In a tick the role is the skill, and the subagents have their own table.
- The first trial of a cheaper model is not part of this card. The observations of the snapshot name the candidate.
