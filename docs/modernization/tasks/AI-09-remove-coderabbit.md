---
id: AI-09
title: Remove CodeRabbit (config, mentions, process)
workstream: WS1
status: issue
issue: 237
depends_on: [SDD-06]
touches: [.coderabbit.yaml, CLAUDE.md, AGENTS.md, .claude/skills/review-comments/, .claude/skills/create-pr/, .claude/skills/story-cycle/, docs/]
size: S
human_gate: true
---
## Goal
CodeRabbit is gone (T-25). Our own background reviewer from SDD-06 is the only automated reviewer.

## Scope
- Delete `.coderabbit.yaml`.
- Remove every mention of CodeRabbit from CLAUDE.md, AGENTS.md (for example "main receives PRs after local review + CI + CodeRabbit"), skills (`review-comments`, `create-pr`, `story-cycle` if still present), docs and memory notes.
- **Human step:** uninstall the CodeRabbit GitHub App from the repo. This is outward-facing, so the human does it or approves the exact action.
- If SDD-06 has not landed yet when this card is picked up, stop. The order is: own reviewer first, removal second.

## Acceptance criteria
- `git grep -ni coderabbit` finds nothing outside `docs/history`.
- The next PR gets reviewed by the SDD-06 reviewer only.
