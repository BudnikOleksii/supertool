---
id: AI-04
title: AGENTS.md as the root map + nested AGENTS/CLAUDE pairs; startup context ≤ 7.5k tokens
workstream: WS1
status: todo
depends_on: [AI-02, AI-03]
touches: [AGENTS.md, CLAUDE.md, apps/*/AGENTS.md, apps/*/CLAUDE.md, packages/*/AGENTS.md, packages/*/CLAUDE.md, docs/ai/knowledge/]
size: M
human_gate: true
---
## Goal
Every session starts with a short map. Details load only in the places where they apply.

## Context
- `_sources/ai-spike.md` §2.4.1–2.4.3 and §2.5.2 (the "ladder")
- Decisions T-09, T-10, T-23
- pdfaid layout: `CLAUDE.md` = `@AGENTS.md`, plus nested `packages/*/AGENTS.md` (read them with `gh api`)

## Scope
1. **Baseline.** On a fresh clone, run `/context` and record the system, memory and skills token counts in the PR.
2. **Root files.**
   - `AGENTS.md`, at most 200 lines, covers:
     - what the repo is;
     - the workspace map and commands;
     - hard rules, one line each;
     - dependency direction;
     - "where to look next" links.
   - `CLAUDE.md` = `@AGENTS.md` plus only the Claude-specific lines.
3. **Nested pairs.** Add `AGENTS.md` + `CLAUDE.md` (containing `@AGENTS.md`) to `apps/api`, `apps/money-tracker`, `apps/storybook`, and every `packages/*` that has its own rules:
   - Nest DI and drizzle for the API;
   - RSC and actions for money-tracker;
   - SCSS tokens for ui.

   Move package-local text out of the root and out of `.claude/rules` into these files.
4. **Long-form knowledge.** Testing recipes, gotchas from memory and the visual-QA how-to go to `docs/ai/knowledge/*.md`. Link each one from the `AGENTS.md` it belongs to.
5. **Skills and commands.** Set `disable-model-invocation: true` on the ones only a human runs. Shorten every description to at most 2 lines.
6. **Re-measure.** Record the new number. The target is at most 7.5k tokens of instructions at session start.

## Human gate
Show the new root `AGENTS.md` to the human before deleting the old text.

## Acceptance criteria
- Root `AGENTS.md` is at most 200 lines.
- Every nested `AGENTS.md` has a sibling `CLAUDE.md` with `@AGENTS.md`.
- The PR shows the `/context` numbers before and after.
- No rule describes a package or path that does not exist (T-09).

## Verification
Run `/context` in a fresh worktree. Check links, using the AI-05 script if it has already been merged.

## Follow-ups
- From ARCH-01: `AGENTS.md` must name `docs/architecture/target-architecture.md` as the frontend pattern authority (with `docs/history/bmad/planning-artifacts/architecture.md` as the as-built reference until the migration lands), the same pointer ARCH-01 put into `CLAUDE.md`. It should also carry the knowledge-delta rule of the architecture doc §16 (a code PR that changes how the system is built updates the architecture doc, the nested `AGENTS.md` and `decisions.md`, or states "no delta").
