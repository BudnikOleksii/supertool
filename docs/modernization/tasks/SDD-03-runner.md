---
id: SDD-03
title: afk-loop runner — claude -p per tick, AFK-NEXT, backoff, kill switch, budget, logs
workstream: WS4
status: todo
depends_on: [SDD-02]
touches: [scripts/afk/afk-loop.mjs, package.json, .gitignore (.afk/)]
size: M
human_gate: false
---
## Goal
Run any role autonomously with a clean context on every tick, in parallel instances, safely.

## Context
- Notion page "4. Рантайм і запуск" (summarized in ws4)
- Claude Code docs: headless `claude -p`, `--permission-mode auto`, `--max-budget-usd`, scheduled tasks and `/loop`. Check the current flags with the claude-code-guide agent or the docs.

## Scope
- **Command.** `pnpm afk:loop <role> [--instance N] [--once]`.
- **Each tick:**
  1. Check `.afk/STOP`.
  2. Ensure the instance's worktree exists: `.claude/worktrees/afk-<role>-<N>`, based on `origin/main`.
  3. Run `queue.mjs`. An empty queue backs off without starting a model. The team lead's `gate` and `merge` phases are executed by the runner through `gates.mjs`, `gh pr merge --squash --match-head-commit` and `unblock.mjs`, also without a model (T-36, T-38).
  4. Otherwise run `claude -p "/afk-<role> <agent-id>" --output-format json …` in it, with the model configured for the phase.
  5. Parse the last `AFK-NEXT:` line, then act on it:
     - `continue`: run the next tick now;
     - `wait N`: sleep N seconds;
     - `idle`: back off 5 → 10 → 20 → 30 min;
     - `human`: call the `notify.command` hook from config (a macOS notification in v1, T-34), then idle;
     - `stop`: notify and exit.
  6. Three broken ticks in a row (no directive, or a crash) stop the runner.
- **Cost and logs.** A per-tick budget cap, a per-story cap and a daily cap across all runners; reaching the daily cap notifies and exits (T-37). Log cost and duration from the JSON result to `.afk/logs/<role>-<N>.jsonl`.
- **Dev-server lock.** `.afk/locks/devserver` for visual QA, because auth is pinned to `:3000`.
- **Prototype checks 1 and 3.** Thresholds are in `docs/sdd/prototype-checks.md`: 10 consecutive clean ticks covering every model-driven phase; idle and CI-wait ticks cost 0 USD. Record the results there.

## Acceptance criteria
- `pnpm afk:loop code-reviewer --once` works against a real PR in this repo. (Code reviewer can be a stub until SDD-06.)
- The kill switch stops all instances before their next tick.
- Two instances of one role use separate worktrees.
