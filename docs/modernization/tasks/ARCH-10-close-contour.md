---
id: ARCH-10
title: Wave 6 — close the contour
workstream: WS3
status: issue
issue: 236
depends_on: [ARCH-09]
touches: [packages/lint-config/architecture-limits.json, packages/lint-config/, AGENTS.md, "packages/*/AGENTS.md", docs/architecture/]
size: M
human_gate: false
---
## Goal
The target architecture is the only architecture. Nothing legacy, no suppressions, no rules about old conventions.

## Scope
- **Limits.** `packages/lint-config/architecture-limits.json` is empty (`{}`, T-62). Remove the legacy package types from the boundaries map. Flip `apps/money-tracker` from `legacy-app` to `app`, so it may import only `surfaces`, `app-shell` and `config`.
- **Agent rules.** Remove the "legacy code / two conventions" text from every `AGENTS.md` (pdfaid wave 29).
- **Pattern authority.** `docs/architecture/target-architecture.md` describes what exists, with no "planned" sections left. The old architecture doc lives only in `docs/history`. Remove the "as-built reference" mention of the archived doc from the pattern-authority pointer in `CLAUDE.md` / `AGENTS.md`.
- **Debt tables.** Every "Debt by slice" table is empty.
- **Measure.** Run AI-05 `ai:check` and lower the budget threshold if the context shrank.

## Acceptance criteria
- `pnpm lint:arch:summary` reports that no violations are counted and the limits file is empty.
- Fixtures, all gates and e2e are green.
