---
id: AI-01
title: Prune generic agents, dead commands and the duplicate .agents/ tree
workstream: WS1
status: done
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

## Outcome
- **Line counts** (`.claude/agents` + `.claude/commands`): 7,320 before (6,862 + 458) → 167 after (0 + 167).
- **`.agents/skills/`** (389 files, 59,719 lines): deleted, not symlinked.
  - Written by two installers, inferred from git history (neither was re-run to confirm): the BMAD installer (`_bmad/_config/manifest.yaml` lists `ides: [claude-code, cursor]`) added the `bmad-*` copies, and the `skills` CLI that maintains `skills-lock.json` added the third-party copies.
  - Read by tools that follow the cross-tool `.agents/skills` convention (Cursor, Codex). The repo has no configuration for either, and Claude Code reads `.claude/skills` only.
  - Every file in it was identical to its `.claude/skills` counterpart; the tree had already drifted behind (`grill-me`, `grilling`, `handoff`, `project-context`, `review-comments`, `story-cycle` existed only in `.claude/skills`).
  - `.agents/` is now in `.gitignore`, so a re-run of either installer cannot bring it back into the repo.
- **References:** nothing in `.claude/settings.json`, `CLAUDE.md`, `.coderabbit.yaml` or the kept commands referenced a deleted agent, command or `project-context`. No fix was needed in `fix-issue.md` or `review-pr.md`.

## Follow-ups
- **AI-02 / AI-06:** `.oxlintrc.json`, `.oxfmtrc.json` and `.stylelintignore` still list `.agents/`. The entries are harmless and keep a locally regenerated copy out of lint; drop them once no installer writes there.
- **AI-03:** `.claude/commands/fix-issue.md` points at `_bmad-output/planning-artifacts/architecture.md`. The file exists today; repoint it when the architecture doc moves.
- **AI-03:** removing `_bmad/` removes the `cursor` IDE target that wrote the `bmad-*` half of `.agents/skills`.
- **AI-08:** install third-party skills for Claude Code only, so the `skills` CLI stops writing `.agents/skills`. `story-cycle` is in `.claude/skills` but has no `skills-lock.json` entry. Done in AI-08: skills are vendored by hand from pinned commits (see `docs/ai/knowledge/skills.md`) and `story-cycle` has a lock entry.
- **AI-08:** `.claude/skills/subagent-driven-development` dispatches `superpowers:code-reviewer`, a plugin agent that is not installed here. It was never one of the 23 deleted agents. Done in AI-08: the skill was removed.
- **Docs left as written:** `context/current-state.md` (audit snapshot of 2026-12-20) and `workstreams/ws4-sdd.md` (idea sources) still name the deleted agents and `/find-improvements`. SDD-08 already says to read that command from git history.
