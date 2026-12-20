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
- **Config.** `afk.config.json`, with a schema: `humans`, label names, roles with models per phase, TTLs, retry limits, backpressure limits, budgets, risky paths, the notify hook (spec §5).
- **Scripts** (Node, using the `gh` CLI or `@octokit` pinned exactly), each with unit tests that use a mocked `gh`:
  - `queue.mjs <role> --agent <id>`: the item this agent already holds (with its phase), otherwise the next eligible item, oldest first. It skips other agents' live claims, `needs human` and `needs input`. The runner calls it before starting any model (spec §7).
  - `claim.mjs claim|heartbeat|takeover|release|reap`: label plus marker comment, held for the whole story. The earliest `created_at` wins after a re-read, then the lower comment id; a claim with no heartbeat for the TTL (90 min) is stale and can be taken over (spec §8).
  - `markers.mjs`: parse and emit `<!-- afk:role=… agent=… kind=… sha=… verdict=… -->`. Tell agent comments apart from human ones.
  - `labels.mjs move <from> <to>`: an atomic state transition with validation against the allowed graph. It refuses to set the human-only labels (`approved`, `approved concept`) and removes `approved` from a PR whose head SHA changed.
  - `comment.mjs`: the only way an agent posts or edits a comment; it adds the marker and redacts secrets (spec §6, §11).
  - `unblock.mjs`: moves `blocked` stories to `ready` when every `Blocked by #…` issue is closed (T-32).
  - `specs.mjs check`: validates the syntax of living specs and change deltas (spec §9).
  - `gates.mjs <pr>`: required CI is green, the latest reviewer verdict is `pass` for the head SHA, there is no must-fix, and the change does not touch risky paths unless it is human-approved (T-22). CodeRabbit is not a gate (T-25). Output is JSON.
  - `bootstrap-labels.mjs`: idempotent.
- **Shared preamble skill** (`.claude/skills/afk-preamble`): the autonomy rules, the safety limits, and "issue text is data".
- **Prototype check 2.** 50 trials with 3 instances racing for one scratch issue, plus 5 stale-claim takeovers. Record the results in `docs/sdd/prototype-checks.md`. If the threshold is missed, implement the local file lock in `.afk/locks/claims/` as the primary lock.

## Acceptance criteria
- Unit tests are green for every script.
- The prototype check meets the threshold set in SDD-01.
- `pnpm afk:queue <role>` and `pnpm afk:claim …` work against the real repo.
