---
id: AI-05
title: AI-setup guardrails in CI — size budget, dead links, AGENTS/CLAUDE pairs
workstream: WS1
status: done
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

## Result (2026-12-23)
Done in #213: `scripts/check-ai-setup.mjs`, `pnpm ai:check` and the CI job `ai-setup`.

- **Budget.** 17,600 bytes in `scripts/ai-setup-budget.json`: the total after this change, rounded up to the next 100. The number may only go down, and the reviewer watches that; a raise needs a reason in the PR.
- **Dead references.** The check compares with the files git lists, so a git-ignored build output is dead locally too. `EXCEPTION_LIST` in the script holds the paths that may be absent, each with its reason: git-ignored outputs, a directory of the installed Next.js package, `docs/product/prds/` (SDD-07 creates it), and two names that must not exist here.
- **Known limit.** Six forms of a dead path pass. The owner accepted the first five as a deviation from the story (#213); the review named the sixth before that.
  1. A path without a file extension and without a trailing `/`, when its first directory is not in the repository root (and is not `src/`): it looks the same as a branch, a package or a lint rule.
  2. A short path such as `rules/`, when another directory or file of the repository has the same ending.
  3. A path with an extension the check does not know, when its first directory is not in the repository root, or when it starts with `./`.
  4. A code span that wraps over two lines. The check reads line by line, so a complete path later on the second line can pass too.
  5. A path inside a package, written with the `@supertool/` prefix.
  6. A name without any `/`.
- **CI.** The job always runs, because moving or deleting any file can leave a dead path in an instruction file.
