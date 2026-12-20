---
id: AI-04
title: AGENTS.md as the root map + nested AGENTS/CLAUDE pairs; startup context ≤ 7.5k tokens
workstream: WS1
status: in-progress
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
- Found in phase 1, out of scope here:
  - `.github/pull_request_template.md` still names `en.json` / `uk.json`, the `example/track-my-life` reference capture and the "Story 1.9 protocol"; none of them exists any more.
  - `README.md` "Workspace layout" still says the apps and packages "arrive in Stories 1.2–1.4" and mentions `example/`.
  - `.claude/commands/fix-issue.md` and `.claude/commands/review-pr.md` restate conventions and point at the as-built architecture file only; they should point at `AGENTS.md` once it is the root.
  - A new API environment variable must also be declared in `turbo.json` `globalEnv`; today that is written down nowhere in the repo. AI-07 (memory) is the place to decide whether it becomes a line in `apps/api/AGENTS.md` or a check.
  - The enforcement tags on the hard rules of the root `AGENTS.md` (`[ci: …]`, `[review]`) are kept by hand; AI-05 can add the test that fails on a tag pointing at a job that no longer exists.

## Phase 1 (2026-12-21) — drafts on the branch, waiting for the human gate

Owner decisions taken in the grilling session of 2026-12-21:

1. Nested pairs now only for `apps/api`, `apps/money-tracker` and `apps/storybook` (plus the existing `apps/e2e`). No pairs for `packages/*`: ARCH-04 … ARCH-10 move or delete those packages, and each wave writes the `AGENTS.md` of its target package. `packages/lint-config/AGENTS.md` belongs to ARCH-02a.
2. Only the single-app rules move into the nested files (`nestjs-apis.md`, `next-app.md`, `storybook.md`). The cross-cutting rules (`javascript`, `typescript`, `react`, `i18n`, `styles`) stay in `.claude/rules/`. A part of a "single-app" rule that in fact applies outside its app stays in `.claude/rules/`.
3. The committed `apps/money-tracker/AGENTS.md` is the single source for that app; the `AGENTS.md` blocks that `next dev` writes are switched off only through a documented option.

Added in phase 1 (nothing deleted yet): root `AGENTS.md`; the three nested `AGENTS.md` + `CLAUDE.md` pairs; `.claude/rules/next-navigation.md` (the locale-aware navigation part of `next-app.md`, which also binds `packages/shell` and `packages/widgets`); `docs/ai/knowledge/testing.md` and `docs/ai/knowledge/visual-qa.md`.
