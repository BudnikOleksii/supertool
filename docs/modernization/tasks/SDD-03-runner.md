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
  3. Run `claude -p "/afk-<role> <agent-id>" --output-format json …` in it.
  4. Parse the last `AFK-NEXT:` line, then act on it:
     - `continue`: run the next tick now;
     - `wait N`: sleep N seconds;
     - `idle`: back off 5 → 10 → 20 → 30 min;
     - `human`: send a macOS notification, then idle;
     - `stop`: notify and exit.
  5. Three broken ticks in a row (no directive, or a crash) stop the runner.
- **Cost and logs.** A per-tick budget cap. Log cost and duration from the JSON result to `.afk/logs/<role>-<N>.jsonl`.
- **Dev-server lock.** `.afk/locks/devserver` for visual QA, because auth is pinned to `:3000`.
- **Prototype checks 1 and 3.** Measure the cost of an idle tick and the stability of a long tick, with subagents, Docker and Playwright. Record the results.

## Acceptance criteria
- `pnpm afk:loop code-reviewer --once` works against a real PR in this repo. (Code reviewer can be a stub until SDD-06.)
- The kill switch stops all instances before their next tick.
- Two instances of one role use separate worktrees.
