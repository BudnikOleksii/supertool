---
id: AI-02
title: Rewrite .claude/rules — fix contradictions, scope paths, drop what linters enforce
workstream: WS1
status: todo
depends_on: [AI-01]
touches: [.claude/rules/, .coderabbit.yaml, CLAUDE.md]
size: M
human_gate: false
---
## Goal
Every rule is correct and stated once. Each rule applies only to the paths it covers, and covers only what a linter cannot check.

## Context
- `context/current-state.md` → AI setup (list of contradictions)
- `_sources/ai-spike.md` §2.4.1–2.4.2 (what belongs in the root and what goes down the ladder)
- Decisions T-23 (AGENTS.md primary, no generator) and T-25 (CodeRabbit is going away)

## Scope
- **`nestjs-apis.md`**: rewrite it for supertool and scope it to `apps/api/**`.
  - Remove the generic "You are a senior…" text.
  - Remove the contradictions: named vs arrow functions, "no default exports" (Next pages need default exports), "e2e per module" (there are none).
- **`react.md`**:
  - Fix the references to the missing `rsc-api.ts`/`server-api.ts`; the real helper is `createServerApiClient`.
  - Replace FID with INP.
  - Remove the `example/track-my-life` references (that directory is gone) but keep the patterns.
- **`i18n.md` vs CLAUDE.md hard rule 4**: split messages (`messages/{en,uk}/*.json`) are the truth. Fix CLAUDE.md and `.coderabbit.yaml` to match.
- **`styles.md`**: fix the un-namespaced `@include media-l`.
- **Lines that restate a linter**: delete them (barrel files, `id-length`, `consistent-type-imports`, "avoid any").
  - If a convention exists only in prose (for example `FC<Props>`), keep it and add a follow-up "turn into a lint rule" for ARCH-02.
- **Duplicates**: give each convention one home. The no-comments rule, `@Inject`, kebab/Pascal naming and money-as-strings currently appear in CLAUDE.md, rules, memory and coderabbit.
  - Hard rules belong in the root map; details belong in a rule file.
  - Everywhere else links to that home.
- **`.coderabbit.yaml`**: do not invest in it (T-25). Only remove the two wrong statements (no-PascalCase, single `en.json`) so it stops contradicting the rules until AI-09 deletes it.

## Acceptance criteria
- No two instruction files contradict each other. The PR lists the contradictions that were resolved.
- Every rule file has `paths:` frontmatter narrower than `**/*.ts`, unless the rule is truly global.
- The PR shows the total rule line count before and after.

## Verification
Cross-read the files by hand. `git grep -n 'example/'` finds nothing in instruction files.
