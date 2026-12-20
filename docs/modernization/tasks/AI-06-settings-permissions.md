---
id: AI-06
title: Tighten settings, permissions, hooks and MCP config
workstream: WS1
status: todo
depends_on: [AI-01]
touches: [.claude/settings.json, .mcp.json, .claude/hooks/]
size: S
human_gate: true
---
## Goal
Give the autonomous agents (WS4) safe defaults: the important prohibitions become permissions, not prose.

## Context
- `_sources/ai-spike.md` §2.5.4 (permissions, auto mode)
- `workstreams/ws4-sdd.md` → Safety (never force-push, never push to main, never edit settings or `.env`)

## Scope
- **`settings.json`**:
  - Replace `Edit(**)` and `Write(**)` with rules scoped to the repo.
  - Narrow `Bash(pnpm *)` to the scripts that are actually used.
  - Deny:
    - `git commit --no-verify` and `git push --no-verify`;
    - `git push --force*` and `git push origin main`;
    - edits to `.claude/settings*.json` and `.env*`;
    - `rm -rf` outside the worktree.
- **Format hook.** Keep the PostToolUse format hook and prove it actually fires. The spike found a pdfaid hook that never ran because its matcher was wrong.
- **`.mcp.json`**. Keep only the servers that are needed (context7), with pinned versions.
- **`settings.local.json`**. It is personal and git-ignored, so don't edit it without approval. Show the human a cleaned version without the one-off sed/awk lines and without `Bash(git *)` and `Bash(python3 *)`.

## Human gate
The human approves the permissions diff.

## Acceptance criteria
- The PR shows that a deliberate `git push --force` and a `--no-verify` commit are denied.
- The PR shows that the format hook fires on Edit.
