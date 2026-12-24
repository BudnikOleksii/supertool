---
id: SDD-08
title: Researcher + concept reviewer roles (idea index, rotation, backpressure)
workstream: WS4
status: issue
issue: 247
depends_on: [SDD-07]
touches: [.claude/skills/afk-{researcher,concept-reviewer}/, afk.config.json]
size: M
human_gate: false
---
## Goal
Keep a steady, deduplicated flow of improvement ideas that does not swamp the human.

## Context
- Notion "1. Ролі" → Researcher, Concept reviewer
- `.claude/commands/find-improvements.md` (deleted in AI-01; read it from git history for ideas)

## Scope
- **Researcher.**
  - Rotate through the focus areas in config (UX, performance, a11y, new features, competitors), picking the area with the fewest fresh proposals.
  - Read the full `idea` index, open and closed, and state "differs from #…".
  - Use the issue template: problem → hypothesis → arguments → references → rough size → success metric.
  - Backpressure: wait while `propose` + `initial concept` ≥ N.
- **Concept reviewer.** Play devil's advocate on value, scope, alternatives and risks. Close duplicates with a link. Give a verdict, then move the issue to `initial concept`.

## Acceptance criteria
- 3 ticks produce 3 distinct, non-duplicate ideas.
- Backpressure stops the researcher at the limit.
