---
id: SDD-10
title: Human inbox, notifications, papercuts, retro agent
workstream: WS4
status: issue
issue: 249
depends_on: [SDD-05]
touches: [.claude/skills/afk-{inbox,retro}/, scripts/afk/]
size: M
human_gate: false
---
## Goal
The human can see at a glance what is waiting on them, and the harness improves itself from evidence.

## Scope
- **`pnpm afk:inbox`** (script; an `/afk-inbox` skill may wrap it). Lists everything with `needs input`, `needs human`, `initial concept`, and PRD PRs waiting for `approved`, oldest first, with one-line context and a link.
- **Notifications (T-34).** macOS notification through the `notify.command` config hook; the runner calls it on `human` and `stop`. Other channels are added as hook commands, not in the runner.
- **Papercuts.** Any agent can file a "what got in my way" report under a `papercut` label (Uber idea). These feed the retro.
- **Retro agent.**
  - Runs after N closed stories.
  - Reads the PRs, fix rounds, `needs human` events, papercuts and cost logs.
  - Proposes changes to rules, skills or lint rules as a normal PR. The harness is an artifact with an owner (Agoda).
- **Usage data, light version.** A hook logs which skill or agent was invoked, by which role, and how long it took, to `.afk/usage.jsonl` (spike §2.5.7, local only, no telemetry). The retro uses it to prune unused parts.

## Acceptance criteria
- The inbox shows correct items on the live repo.
- The first retro PR is opened from real pilot data.
