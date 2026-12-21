---
id: AI-10
title: Local analytics of AI usage — cost, time, model, skill and phase per tick and per session
workstream: WS1
status: todo
depends_on: [SDD-05]
touches: [.claude/settings.json (hooks), .claude/hooks/, scripts/afk/, scripts/ops/, docs/sdd/, docs/ai/knowledge/]
size: M
human_gate: true
---
## Goal
Know what the AI setup costs and where the time goes, per operation, so the setup can be tuned on numbers instead of impressions: which model per phase, which skills and subagents are worth their cost, where ticks wait.

## Context
- Owner request, 2026-12-21: collect usage and cost statistics through hooks; use them to improve the setup. Expected first outcome: move the writing phases from `claude-fable-5-2` to `claude-opus-5-5`, which did very well in review and is an order of magnitude cheaper.
- Baseline: `docs/sdd/tick-analytics-2026-12-21.md` (36 ticks of the first pilot day, copied by hand from `.afk/logs/*.jsonl`).
- What exists: the runner logs one JSON line per tick (`at`, role, item, phase, model, `costUsd`, `durationMs`, directive, `broken`) to the git-ignored `.afk/logs/`; `claude -p --output-format json` returns `total_cost_usd`, `num_turns`, `duration_ms`, usage per model. Interactive sessions and background subagents of the orchestrator log nothing.
- Hooks in place: `PreToolUse` guard (`scripts/ops/guard-bash.mjs`), `PostToolUse` formatter (`.claude/hooks/format.sh`).
- Hard constraint (root `AGENTS.md`): local-only runtime, **no external telemetry**. Everything stays on the machine; nothing is sent anywhere.

## Scope (to be settled in the grilling)
- **Collect.** Claude Code hooks (for example `PostToolUse`, `SubagentStop`, `Stop` / session end) append JSON lines to a git-ignored local store: session or tick id, role / skill / subagent, model, tool calls by kind, tokens and cost where available, wall time, lock waits. The runner keeps its tick log and links it to the hook records.
- **Report.** A script (`pnpm afk:stats` or similar) that prints cost and time by role, phase, model, skill and story, and the ratio of waiting to working.
- **Keep.** A periodic snapshot of the aggregates in `docs/sdd/` (like the 2026-12-21 file), so the numbers outlive the machine; no raw logs in git.
- **Experiment.** Same story class, `phaseModels` with Fable vs. Opus for spec / implement / fix: cost, fix rounds, reviewer must-fixes. Decide the model map on the result (a decision in `decisions.md`).

## Questions for the grilling
1. Which events are worth a hook (cost of the hook itself vs. value), and does a hook see cost at all, or only the runner's `claude -p` result?
2. Where the local store lives (repo `.afk/`, or the user's Claude directory), retention, and redaction of prompts and tool input (secrets must never land in it).
3. Whether interactive and orchestrator sessions are measured too, or only afk ticks.
4. The format of the committed snapshots and how often they are taken.
5. The protocol of the Fable → Opus experiment: how many stories, which metrics decide.

## Acceptance criteria
- Every afk tick and every subagent run of a tick produces a local record with model, cost, duration and the phase or skill; a report script aggregates them.
- No record leaves the machine; no secret or prompt text is stored (a test pins the redaction).
- A committed snapshot replaces the hand-made `tick-analytics-2026-12-21.md` method.
- The model-per-phase decision is taken on the experiment's numbers and recorded.
