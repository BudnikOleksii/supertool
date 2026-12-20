---
id: AI-02
title: Rewrite .claude/rules — fix contradictions, scope paths, drop what linters enforce
workstream: WS1
status: done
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

## Result
- Rule lines (`.claude/rules/*.md` + `CLAUDE.md`): 399 before → 293 after. `nestjs-apis.md` went from 152 to 41.
- `react.md` was split: component conventions stay in `react.md` (all `.tsx` in `apps/` and `packages/`); RSC reads, server actions and routing moved to the new `next-app.md`, scoped to `apps/money-tracker/src/**`.
- Lint coverage was checked with a throw-away probe file under `packages/ui` (`pnpm --filter @supertool/ui lint`), not by reading the config. Deleted as lint-enforced: `no-explicit-any`, `consistent-type-imports`, `consistent-type-definitions` (interface over type), `no-magic-numbers`, `react/jsx-curly-brace-presence`, stylelint `selector-class-pattern` (camelCase classes).

## Follow-ups
- **ARCH-02 — turn prose into lint rules.** The probe showed these conventions pass `pnpm lint` today, so they stay as prose until a rule with a failing negative fixture exists (T-08):
  - No re-exports / barrel files. `oxc/no-barrel-file` is enabled but only fires above its module threshold; `export { x } from './y'` and `export * from './y'` both pass.
  - `FC<Props>` component typing.
  - No `enum`; no `as` assertions outside `as const` and test doubles.
  - Named exports only, with default exports allowed for framework files (`import/no-default-export` is off; needs per-file overrides).
  - Arrow functions only (`func-style` rejects declarations but accepts `const f = function () {}`).
  - `list` suffix for arrays, `UPPER_SNAKE_CASE` constants, function-name prefixes.
  - `on*` callback props, `handle*` handlers, block bodies for handlers.
  - No comments (only `capitalized-comments` fires today) and no TODO comments.
  - `translate` as the `useTranslations` variable name; no hardcoded namespace literals; no hardcoded route literals; `NavigationLink`/next-shared navigation instead of `next/link` and the wrapped `next/navigation` APIs.
  - Explicit `@Inject` on constructor params (already planned in ARCH-11 / T-24).
  - Styles: tokens only (no ad-hoc colors/sizes), namespaced `@use` for mixins and breakpoints.
- **Human decision — constant naming.** `javascript.md` says named constants are `UPPER_SNAKE_CASE` (`ROUTES`, `I18N_NAMESPACE`), while `typescript.md` shows the enum-replacement object in PascalCase (`ErrorCode`), and the code has both. Both texts are left as they were; pick one rule or state the exception.
- **Human decision — hard rule 7.** The `example/` directory is gone, so the rule now names "a reference repository" without the path. Decide whether to keep it, drop it, or merge it with T-19 (never copy pdfaid code).
- **AI-09:** `.coderabbit.yaml` still mentions `example/` twice (`path_filters` and the ED1 line), so `git grep -n 'example/'` still matches that file. This card only removed its two wrong statements (T-25). `CLAUDE.md` → Branches still lists CodeRabbit as a merge gate, which contradicts T-25.
- **AI-04:** `CLAUDE.md` still carries the stale "(Story 1.4+)" notes and "apps arrive in later stories".
- **AI-06 (or a tooling card):** `.oxlintrc.json`, `.oxfmtrc.json` and `.stylelintignore` still list `.agents/`, and `.oxlintrc.json` lists `example/**`. None of them is in this card's `touches`.
- **AI-07:** the memories `nest-di-explicit-inject`, `pascalcase-component-filenames` and `fc-props-convention-not-lint-enforced` duplicate rules that now have one home in the repo; `follow-example-repo-patterns` points at the deleted `example/track-my-life`.
- **ARCH-11:** its `api-boundaries/explicit-inject` item says "See CLAUDE.md" for the `@Inject` rule; the rule's home is now `.claude/rules/nestjs-apis.md`.
- Removed as unused in the code (no call sites): the `useFormStatus` line of `react.md`. The `useActionState` line stays (three form hooks use it) and now lives in `next-app.md`.
