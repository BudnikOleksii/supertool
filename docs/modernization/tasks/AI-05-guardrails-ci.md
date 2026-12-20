---
id: AI-05
title: AI-setup guardrails in CI — size budget, dead links, AGENTS/CLAUDE pairs
workstream: WS1
status: todo
depends_on: [AI-04]
touches: [scripts/check-ai-setup.mjs, scripts/ai-setup-budget.json, .github/workflows/ci.yml, .github/pull_request_template.md, package.json]
size: S
human_gate: false
---
## Goal
Make it impossible for the AI setup to grow back or rot unnoticed (spike §2.6, stage 1 "oversight").

## Scope
- **`scripts/check-ai-setup.mjs`** (Node, no dependencies, with a unit test) checks four things:
  - **Size budget.** It counts the bytes, or an approximate token count, of the root `AGENTS.md`, `CLAUDE.md` and every skill, command and agent description. It fails when the total exceeds the threshold committed in `scripts/ai-setup-budget.json`. That threshold may only go down.
  - **Dead references.** Every `@path`, markdown link and backticked repo path in instruction files must exist.
  - **Pairs.** Every nested `AGENTS.md` has a sibling `CLAUDE.md` containing `@AGENTS.md`.
  - **Frontmatter.** Every skill has a `name` and a `description`.
  - **Skills lock.** The keys of `skills-lock.json` equal the directory list of `.claude/skills/` (follow-up from AI-08; the one-liner is in `docs/ai/knowledge/skills.md`).
- **Wiring.** Add an `ai-setup` job to `ci.yml` and a root `pnpm ai:check` script.
- **PR template.** Add the checkbox "AI setup change? (budget updated / reason)".

## Acceptance criteria
- Negative tests pass: a fixture with a dead link fails, and a fixture with a missing pair fails.
- The CI job is green on `main`.

## Verification
Run `pnpm ai:check`, the script's unit tests, and a CI run.
