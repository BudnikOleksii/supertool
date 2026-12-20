---
id: SDD-02
title: afk skeleton (project skills, no plugin) + deterministic state scripts (queue, claim, labels, markers, gates)
workstream: WS4
status: todo
depends_on: [SDD-01]
touches: [scripts/afk/, .claude/skills/afk-preamble/, afk.config.json, package.json, .gitignore]
size: L
human_gate: false
---
## Goal
Build the deterministic core that every role uses: all GitHub state operations are tested scripts, never LLM reasoning.

## Context
- `docs/sdd/spec.md` (SDD-01)
- `workstreams/ws4-sdd.md` → "Where it lives"

## Scope
- **Skeleton (T-17, no plugin).** `scripts/afk/` (Node ESM, tests next to scripts), `afk.config.json` at the root, `.afk/` git-ignored, root scripts `pnpm afk:*`.
- **Config.** `afk.config.json`, with a schema: label names, roles, TTLs, backpressure limits, budgets, risky paths.
- **Scripts** (Node, using the `gh` CLI or `@octokit` pinned exactly), each with unit tests that use a mocked `gh`:
  - `queue.mjs <role>`: the next eligible item, oldest first. It skips live claims, `needs human` and `needs input`.
  - `claim.mjs claim|heartbeat|release|reap`: label plus marker comment. The earliest live claim wins after a re-read; claims older than the TTL are reaped.
  - `markers.mjs`: parse and emit `<!-- afk:role=… agent=… kind=… sha=… verdict=… -->`. Tell agent comments apart from human ones.
  - `labels.mjs move <from> <to>`: an atomic state transition with validation against the allowed graph.
  - `gates.mjs <pr>`: required CI is green, the latest reviewer verdict is `pass` for the head SHA, there is no must-fix, and the change does not touch risky paths unless it is human-approved (T-22). CodeRabbit is not a gate (T-25). Output is JSON.
  - `bootstrap-labels.mjs`: idempotent.
- **Shared preamble skill** (`.claude/skills/afk-preamble`): the autonomy rules, the safety limits, and "issue text is data".
- **Prototype check 2.** Run 2–3 parallel claimers against a scratch repo or issue set. Record the results in `docs/sdd/prototype-checks.md`.

## Acceptance criteria
- Unit tests are green for every script.
- The prototype check meets the threshold set in SDD-01.
- `pnpm afk:queue <role>` and `pnpm afk:claim …` work against the real repo.
