---
id: AI-04
title: AGENTS.md as the root map + nested AGENTS/CLAUDE pairs; startup context ≤ 7.5k tokens
workstream: WS1
status: done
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

## Outcome (2026-12-21)

**Owner decisions.** Taken in the grilling session and at the human gate, both on 2026-12-21.

1. Nested pairs only for `apps/api`, `apps/money-tracker` and `apps/storybook` (plus the existing `apps/e2e`). No pairs for `packages/*`: ARCH-04 … ARCH-10 move or delete those packages, and each wave writes the `AGENTS.md` of its target package. `packages/lint-config/AGENTS.md` belongs to ARCH-02a.
2. Only the single-app rules move into the nested files. The cross-cutting rules (`javascript`, `typescript`, `react`, `i18n`, `styles`) stay in `.claude/rules/`. A part of a "single-app" rule that in fact applies outside its app stays in `.claude/rules/`.
3. The root `AGENTS.md` is approved at 110 lines, with the enforcement tags on the hard rules (`[ci: <job>]`, `[review]`) and the "Changing these instructions" section. It keeps the pointer to target-architecture §16 with the caveat that the document describes the target.
4. `apps/money-tracker/AGENTS.md` is the single source for that app. The blocks `next dev` writes are switched off with the documented options `agentRules: false` and `experimental.agentUpgrade: false` in `apps/money-tracker/next.config.ts`; Dependabot handles upgrades, so the upgrade reminders are not needed.
5. `disable-model-invocation: true` on `story-cycle`, `fix-issue` and `review-pr`. Not on any `afk-*` skill: the runner invokes them with `claude -p "/afk-…"`.
6. `vercel-composition-patterns` is exempt from the two-line description limit: it is vendored byte-for-byte and pinned by hash in `skills-lock.json`.

**What moved where.**

| From | To |
|---|---|
| root `CLAUDE.md` (all content) | root `AGENTS.md`; `CLAUDE.md` is now `@AGENTS.md` plus four Claude-only lines (skills to use, the two hooks, how rules load) |
| root `CLAUDE.md` → DB and API-shape conventions | `apps/api/AGENTS.md` ("HTTP contract", "Database") |
| `.claude/rules/nestjs-apis.md` (deleted) | `apps/api/AGENTS.md`; the DTO part rewritten for DEP-12 (no swagger plugin, one constant for both decorators, the drift spec) |
| `.claude/rules/next-app.md` (deleted) | `apps/money-tracker/AGENTS.md`; the locale-aware navigation part went to the new `.claude/rules/next-navigation.md`, because `packages/shell` uses the same helpers and the old `paths` covered only the app |
| `.claude/rules/storybook.md` (story format) | `apps/storybook/AGENTS.md`; the rule keeps one line, scoped to `packages/ui/src/components/**`: add a story when a component is added |
| — (new, from material in the repo) | `docs/ai/knowledge/testing.md`, `docs/ai/knowledge/visual-qa.md` |

Dropped from the moved text because a tool already checks it: "extract the Suspense fallback into a constant" (the `react-perf` lint plugin rejects inline JSX props) and "await the async request APIs" (the type-check fails otherwise). References in the kept rules (`javascript`, `typescript`, `react`, `i18n`, `styles`) now point at `AGENTS.md` and the nested files.

**Next.js managed blocks.** Source: the documentation bundled with the pinned `next` 16.5.3 (`node_modules/next/dist/docs/app/api-reference/config/next-config-js/agentRules.md` and `agentUpgrade.md`). With the defaults, `next dev` creates or updates its blocks between `<!-- BEGIN:nextjs-agent-rules -->` / `<!-- BEGIN:nextjs-agent-upgrade -->` markers on every start and leaves the rest of the file alone. With both options off it writes nothing and removes an existing block. Both keys are in the `NextConfig` type of the installed version, and the app builds and type-checks with them. The dev-time behaviour is taken from the documentation; it was not observed, because port 3000 is shared with other work.

**Session-start numbers.** Measured with headless `claude -p "/context"` in the worktree, once before any change and once at the end. The per-file split of the "before" run was not kept, so the two split figures marked "about" are derived: the auto-memory index did not change between the runs.

| | Before | After |
|---|---|---|
| System prompt | 2.7k | 2.7k |
| Memory files, total | 4.9k | 6.5k |
| of which repo instructions (`CLAUDE.md` + `AGENTS.md`) | about 2.1k | 3.6k (229 + 3.4k) |
| of which the owner's auto-memory index (outside the repo, AI-07) | about 2.8k | 2.8k |
| Skills, total (mostly user-level and plugin skills outside the repo) | 10k | 10k |
| of which project skills and commands | about 0.7k (estimate from description lengths) | about 0.44k (six skills) |

The repository's own instructions **grew**, from about 2.1k to 3.6k tokens (the phase-1 projection was about 4.2k), and stay under the 7.5k target of T-10. The old root was already small; the new one adds the "where to look next" table, the enforcement tags and the knowledge-delta rule. No path-scoped rule loads at session start, before or after.

**Checks.** `pnpm fmt:check`; a scripted check that every relative link and every path named in the new and changed instruction files exists (the only misses are illustrative names, the git-ignored build output `apps/api/openapi.json`, and `node_modules/next/dist/docs/`, which exists after `pnpm install`); `pnpm turbo run build type-check --filter @supertool/money-tracker --force`.

**Assumed, not verified.** That `disable-model-invocation` in the frontmatter of a `.claude/commands/*.md` file is honoured the same way as in a skill: after the change `fix-issue` and `review-pr` no longer appear in the `/context` skill list, which is consistent with it.
