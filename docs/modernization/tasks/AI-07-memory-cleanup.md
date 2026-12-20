---
id: AI-07
title: Prune the auto-memory; move durable repo facts into docs
workstream: WS1
status: todo
depends_on: [AI-04]
touches: [~/.claude/projects/-Users-user-Desktop-projects-supertools-supertool/memory/, docs/ai/knowledge/]
size: S
human_gate: true
---
## Goal
Memory keeps only personal preferences and lessons that span sessions. Facts about the repo move into the repo, where every agent (Codex too) can see them.

## Scope
Sort the 33 memory files into three groups:

- **(a) Obsolete → delete.** Patterns from the `example/` repo, BMAD and story-cycle specifics, the epic-2 story 2.1 note, and items already done.
- **(b) Repo facts → move to the matching `AGENTS.md` or `docs/ai/knowledge/*`, then delete.** Turbo `globalEnv`, the Next standalone rewrite, vitest JSX preserve, drizzle `nullsNotDistinct`, the 57P01 flake, and truncating before seeding.
- **(c) Personal feedback → keep and update.**

Then update `MEMORY.md` to match.

## Human gate
The human approves the classification table before anything is deleted. Memory is outside git, so deletions cannot be undone.

## Acceptance criteria
- `MEMORY.md` lists only (c) entries.
- Every (b) fact can be found in the repo, and the PR lists where each one went.
