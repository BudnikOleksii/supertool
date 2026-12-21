---
id: AI-07
title: Prune the auto-memory; move durable repo facts into docs
workstream: WS1
status: done
depends_on: [AI-04]
touches: [~/.claude/projects/-Users-user-Desktop-projects-supertools-supertool/memory/, docs/ai/knowledge/]
size: S
human_gate: true
---
## Goal
Memory keeps only personal preferences and lessons that span sessions. Facts about the repo move into the repo, where every agent (Codex too) can see them.

## Scope
Sort the 33 memory files into three groups:

- **(a) Obsolete → delete.** Patterns from the `example/` repo, BMAD and story-cycle specifics, the epic-2 story 2.1 note, and items already done.
- **(b) Repo facts → move to the matching `AGENTS.md` or `docs/ai/knowledge/*`, then delete.** Turbo `globalEnv`, the Next standalone rewrite, vitest JSX preserve, drizzle `nullsNotDistinct`, the 57P01 flake, and truncating before seeding.
- **(c) Personal feedback → keep and update.**

Then update `MEMORY.md` to match.

## Human gate
The human approves the classification table before anything is deleted. Memory is outside git, so deletions cannot be undone.

## Acceptance criteria
- `MEMORY.md` lists only (c) entries.
- Every (b) fact can be found in the repo, and the PR lists where each one went.

## Outcome (2026-12-21)

Owner grilling on 2026-12-21. Rules: a memory whose fact is already written in the repo is deleted, not kept; a repo fact goes to the nested `AGENTS.md` of its package, a cross-cutting gotcha to `docs/ai/knowledge/`, the root `AGENTS.md` only when almost every task needs it; memory keeps only the owner's preferences and working rules. The memory directory was backed up outside the repo before anything was deleted, and the memory files are deleted only after this PR merges.

There were 34 memory files, not 33. Each was re-checked against `main` at `b04cc3b`.

**(b) moved into the repo (12 memories, 14 facts; the `H.replace` line comes from a deleted (a) memory):**

| Memory | Now in |
|---|---|
| 57P01 teardown flake | `docs/ai/knowledge/testing.md`, "API integration spec" |
| drizzle `nullsNotDistinct` on `unique()` | `apps/api/AGENTS.md`, "Database" |
| truncate before re-seeding | `apps/api/AGENTS.md`, "Database" |
| new env vars need turbo `globalEnv` and CI placeholders | `apps/api/AGENTS.md`, "Configuration and environment" |
| standalone build fixes `API_URL` in the rewrite | `apps/money-tracker/AGENTS.md`, intro |
| check proxy / redirect / locale changes live; no `x-middleware-*` headers | `apps/money-tracker/AGENTS.md`, "Routing" |
| capture gotchas (operator, `?period=2024-12`, theme forcing, named sessions) | `docs/ai/knowledge/visual-qa.md`, "The running app" |
| which worktree serves `:3000` | `docs/ai/knowledge/visual-qa.md`, "The running app" (with "never kill", per `afk-reviewer.md`) |
| transitions and late CSS before screenshots and axe | `docs/ai/knowledge/visual-qa.md`, "The running app" |
| `--on-*-container` token pairing | `.claude/rules/styles.md` |
| no jest-dom, jsdom popup stubs, nested async server components | `docs/ai/knowledge/testing.md`, "Frontend tests" |
| CSF meta `args`, scoped `aria-hidden-focus` | `apps/storybook/AGENTS.md`, "Stories" |
| `FC<Props>` is not lint-checked | `.claude/rules/react.md` |
| pnpm `H.replace` crash is transient | `docs/ai/knowledge/testing.md`, "Running" |

The product decision "one default currency, no currency filter" lived only in memory and the BMAD archive; it is now T-75 in `decisions.md`.

**(a) deleted, already in the repo or obsolete (19):** background agents cannot prompt (root `CLAUDE.md`), Docker API build (fixed in the Dockerfile), Docker cleanup (root `AGENTS.md`), epic-2 story 2.1, follow the example repo (gone; hard rule 7), explicit `@Inject` (`apps/api/AGENTS.md`, lint rule), vitest JSX preserve (`testing.md`), PascalCase filenames, PoC parity with the reference, repo is public, run tests via pnpm, SDK service classes, seed subcategories, shared constants, shell sidebar layout (code and target architecture), story-cycle, story work via PR, turbo cache masks gates, currency (now T-75).

**(c) kept in memory (3, updated) plus one new:** verify reviewer suggestions against the framework docs; newest stable dependency and complete components first; take screenshots yourself; the owner's orchestration rules (new).
