---
id: AI-01
title: Prune generic agents, dead commands and the duplicate .agents/ tree
workstream: WS1
status: todo
depends_on: []
touches: [.claude/agents/, .claude/commands/, .agents/, .claude/skills/project-context/, skills-lock.json]
size: S
human_gate: false
---
## Goal
Remove setup that costs context and adds nothing. This is spike §2.5.4 applied to supertool.

## Context
- `context/current-state.md` → AI setup
- `_sources/ai-spike.md` §2.4.4 (when a subagent is needed), §2.5.4

## Scope
- **`.claude/agents/`** (23 generic third-party agents):
  - Delete all 23 (T-28). First grep for references (`subagent_type`, agent names, `.claude/skills/*`, `.claude/commands/*`) and fix or remove every reference.
- **`.claude/commands/`**:
  - Delete `find-improvements.md` and `fix-improvements.md`. They point at a missing `IMPROVEMENTS.md`, and the SDD researcher replaces them.
  - Keep `fix-issue.md` and `review-pr.md` until SDD-06/09. Fix any dead references inside them.
- **`.agents/skills/`** is a byte-identical copy of `.claude/skills/`:
  - Find out what writes it (the `skills` CLI or skills-lock?) and what reads it (Codex?).
  - If nothing needs it, delete it and make sure it is not created again.
  - If something does need it, make it a symlink and record the decision.
- **`.claude/skills/project-context`** is an 8-line stub copied from `example/`. Delete it.

## Out of scope
Rules (AI-02), BMAD (AI-03), third-party skills (AI-08).

## Acceptance criteria
- No file references a deleted agent or command. Check with `grep -r` over `.claude`, `CLAUDE.md`, `docs` and `.coderabbit.yaml`.
- `.agents/` is gone, or it is a symlink with the reason recorded in the PR.
- The PR shows the line counts of `.claude/agents` + `.claude/commands` before and after.

## Verification
`git grep -nE 'IMPROVEMENTS.md|project-context|<deleted agent names>'` finds no relevant matches.
