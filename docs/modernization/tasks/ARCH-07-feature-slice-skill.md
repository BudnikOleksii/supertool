---
id: ARCH-07
title: Feature-slice skill + two reference slices (transactions-export, transaction-delete)
workstream: WS3
status: todo
depends_on: [ARCH-05, ARCH-06]
touches: [.claude/skills/feature-slice/, .claude/skills/slice-migration/, docs/ai/knowledge/slice-migration.md, packages/features/, packages/app-shell/src/server-actions/, docs/specs/import-export/, docs/specs/transactions/, apps/money-tracker/]
size: M
human_gate: true
---
## Goal
Make the correct shape the default. A skill scaffolds and guides slice work, and two migrated slices serve as the references that everyone copies.

## Context
- `docs/architecture/target-architecture.md` §3 (segments, public API), §4 (slices and slots), §7 (readers, action factories, bindings), §11 (namespaces, testing per segment), §15 (capabilities and baseline specs), §16 (daily rules).
- Decisions: T-40 (action factory in `api`, `'use server'` binding in `app-shell`, props downward — and its recorded fallback), T-47 (`ui → api → model → lib`), T-49 (one namespace per slice), T-51 (reference slices), T-56 (baseline specs).
- `docs/sdd/spec.md` §9 for the spec format and the change workflow (T-39).
- Notion "механізми контролю" → AI rules §4: our own skill. Don't install `feature-sliced/skills`, which assumes barrels and `pages`. Use its table of contents as a plan.
- pdfaid `.claude/skills/feature-slice/SKILL.md` and `docs/ai/knowledge/slice-migration.md` + `feature-slice-templates.md` (ideas only, T-19)
- `workstreams/ws3-architecture.md` → Migration rules

## Scope
- **`@supertool/features`** package skeleton, with its `AGENTS.md` + `CLAUDE.md` and a "Debt by slice" table.
- **Reference slice 1: `transactions-export`.** Migrate it end to end: export menu, download helper, format types, the export action as a factory in `api`, its binding in `app-shell/src/server-actions/`, the action passed down as a prop. Follow the migration rules: inventory, mapping table, commits in order `git mv → consumers → reshape → delete`, and the e2e suite green. Write its baseline spec into `docs/specs/import-export/spec.md`.
- **Reference slice 2: `transaction-delete`, immediately after.** The canonical `ActionState` + `revalidatePath` mutation, and a slice rendered through a slot of its (still legacy) host. Write its baseline spec into `docs/specs/transactions/spec.md`.
- **`feature-slice` skill.** For a new slice it creates only the segments the plan needs and a test stub for `model` / `api`, then records the decisions in the plan: slice name and capability, segments, which actions the slice exports and where they are bound, which slots it exposes or fills, state criterion (T-15), message namespace, tests per segment, debt, consumers. It links to the reference slices.
- **`slice-migration` skill + `docs/ai/knowledge/slice-migration.md`.**
  - Covers the procedure, the plan template (Inventory + Mapping), the commit order, moving message keys into the slice's namespace in both locales, **and the baseline-spec step** (document the migrated behaviour in the matching capability file; every scenario names its test).
  - The SDD team lead (SDD-05) will call this skill for every ARCH-08 story.
- **Verdict on T-40.** The PR of reference slice 2 states whether the prop threading is acceptable. If it is too heavy, stop and ask the human for the fallback decision before ARCH-08 starts.

## Human gate
The human reviews the reference slices before the skill is declared the template.

## Acceptance criteria
- Both reference slices are merged with zero suppressions in `features/<slice>`, each with its baseline spec and a test behind every scenario.
- Running the skill on a dummy slice produces lint-clean output, and that output is deleted afterwards.

## Carried-over debt (from DEBT triage)
Moved here by the triage of 2026-12-21 (T-66). Each line is an acceptance item of the sub-task or slice named: fix it with a test while the code is moved, or close it with a one-line reason in the DEBT card. The full text of an item is in its DEBT card.

**`transactions-export`**
- DEBT-05 #12 — `downloadBlob` revokes the object URL synchronously after `click()`.
- DEBT-05 #13 — the `X-Result-Truncated` export header is not consumed by the frontend.
  - Owner decision (2026-12-22): a truncated export still downloads the file, and a message under the export button says that only the first part was exported. Text in uk: «Експортовано лише 10 000 транзакцій. Звузьте фільтри, щоб отримати решту»; the en text says the same. The number comes from `MAX_EXPORT_ROWS`, never from the message file.
  - The API already sends the header; the `BackendApi` export result has to carry the flag. The behaviour is new, so it gets a requirement with scenarios in `docs/specs/import-export/spec.md`.

**`transaction-delete`**
- DEBT-05 #2 — the redirect page math uses the unfiltered month total.

## Follow-ups
- **`segment-imports` allow-list (T-72).** With both reference slices merged, decide whether the Allowed column of the §3 external-imports table becomes a complete allow-list for `ui`, `api` and `model`; today `slice-boundaries/segment-imports` enforces only the Forbidden column.
