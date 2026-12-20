---
id: AI-08
title: Review third-party skills; keep a minimal, pinned set
workstream: WS1
status: todo
depends_on: [AI-03]
touches: [.claude/skills/, skills-lock.json]
size: S
human_gate: true
---
## Goal
Keep only the skills that are used and fit this repo. Each kept skill is pinned and has a stated reason.

## Scope
- **Candidates:**
  - superpowers: `brainstorming`, `subagent-driven-development`
  - anthropics: `frontend-design`, `skill-creator`
  - vercel: `next-best-practices`, `vercel-react-best-practices` (71 files), `vercel-composition-patterns`
  - `ui-ux-pro-max` (35 files)
- **For each one, record:**
  - Was it used in the last 3 months? Grep transcripts or PRs if you can, otherwise ask the human.
  - Does it overlap with another skill?
  - Its size.
  - How often its description triggers when it shouldn't.
- **Outcome:** recommend keep or remove for each. After the human approves, remove the rejected ones and update `skills-lock.json`.
- WS4 borrows ideas from superpowers, but that does not require keeping its skills installed.

## Human gate
The human approves the keep/remove table.

## Acceptance criteria
- `skills-lock.json` matches `.claude/skills` exactly.
- Every kept skill and its reason is listed in `docs/ai/knowledge/skills.md` (or in the "where to look" section of the root `AGENTS.md`).
