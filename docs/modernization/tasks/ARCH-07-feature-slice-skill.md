---
id: ARCH-07
title: Feature-slice skill + one reference slice
workstream: WS3
status: todo
depends_on: [ARCH-05, ARCH-06]
touches: [.claude/skills/feature-slice/, .claude/skills/slice-migration/, docs/ai/knowledge/slice-migration.md, packages/features/]
size: M
human_gate: true
---
## Goal
Make the correct shape the default. A skill scaffolds and guides slice work, and one migrated slice serves as the reference that everyone copies.

## Context
- Notion "механізми контролю" → AI rules §4: our own skill. Don't install `feature-sliced/skills`, which assumes barrels and `pages`. Use its table of contents as a plan.
- pdfaid `.claude/skills/feature-slice/SKILL.md` (8 decisions: slice, form on page, backend gateway, state criterion, files, tests, debt, consumers) and `docs/ai/knowledge/slice-migration.md` + `feature-slice-templates.md`
- `workstreams/ws3-architecture.md` → Migration rules

## Scope
- **`@supertool/features`** package skeleton, with its `AGENTS.md` + `CLAUDE.md` and a "Debt by slice" table.
- **Reference slice.** Migrate one small, representative slice end to end, for example `change-password` or `transactions-export`. Follow the migration rules: inventory, mapping table, commits in order `git mv → consumers → reshape → delete`, and the e2e suite green.
- **`feature-slice` skill.** For a new slice it creates the segments (`ui/ model/ api/ lib/`) and a test stub for `model`/`api`, then records the 8 decisions in the plan. It links to the reference slice.
- **`slice-migration` skill + `docs/ai/knowledge/slice-migration.md`.**
  - Covers the procedure, the plan template (Inventory + Mapping), and the commit order.
  - The SDD team lead (SDD-05) will call this skill for every ARCH-08 story.

## Human gate
The human reviews the reference slice before the skill is declared the template.

## Acceptance criteria
- The reference slice is merged with zero suppressions in `features/<slice>`.
- Running the skill on a dummy slice produces lint-clean output, and that output is deleted afterwards.
