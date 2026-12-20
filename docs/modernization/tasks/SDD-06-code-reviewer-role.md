---
id: SDD-06
title: Own background code reviewer (verdict per head SHA, possibly on Codex); replaces CodeRabbit
workstream: WS4
status: todo
depends_on: [SDD-02]
touches: [.claude/skills/afk-code-reviewer/, .claude/commands/review-pr.md (delete at the end), .claude/skills/review-comments/]
size: M
human_gate: false
---
## Goal
Every non-PRD PR gets a project-aware review. The review's verdict is bound to the head SHA, so every new push is reviewed again.

## Context
- `.claude/commands/review-pr.md` and the `review-comments` skill (existing seeds)
- Spike AI §2.5.6: review is an author-side tool, capped at 3 fix rounds
- T-25: this reviewer **replaces CodeRabbit**. It runs in the background on every push. Evaluate running it on Codex (`codex exec` / Codex CLI) for cross-model review (Claude writes, Codex reviews), versus `claude -p`. Pick by review quality on 3–5 real PRs and by cost.

## Scope
- **Queue.** Open PRs without the `PRD` label whose head SHA has no verdict marker yet.
- **What it checks:**
  - conventions from AGENTS.md and the nested AGENTS.md files on the changed paths;
  - the hard rules;
  - security;
  - tests in the same change;
  - that the change matches its spec: the linked story, the archived change folder, and the living spec in `docs/specs/` after the delta (every scenario has a test; the spec describes what the code does);
  - the knowledge-delta claim in the PR body (spec §9.4);
  - the architecture rules that lint cannot catch (Notion "механізми контролю" → AI rules §3): hidden cross-slice calls, logic in handlers instead of `model`, copied read logic, toasts inside hooks.
- **Output.**
  - A single review comment with must-fix vs nit, plus the marker `kind=review sha=<head> verdict=pass|changes`.
  - Inline comments where useful.
  - It never pushes code.
- **Exit.** Delete `review-pr.md` once this role is live, and fold `review-comments` into the team-lead fix loop. Unblocks AI-09 (remove CodeRabbit).

## Acceptance criteria
- On 3 real PRs it produces verdicts that `gates.mjs` consumes correctly.
- A new push invalidates the old verdict.
