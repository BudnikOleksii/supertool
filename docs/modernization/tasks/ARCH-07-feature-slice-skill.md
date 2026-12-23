---
id: ARCH-07
title: Feature-slice skill + two reference slices (transactions-export, transaction-delete)
workstream: WS3
status: done
depends_on: [ARCH-05, ARCH-06]
touches: [.claude/skills/feature-slice/, .claude/skills/slice-migration/, docs/ai/knowledge/slice-migration.md, packages/features/, packages/entities/, packages/app-shell/src/server-actions/, packages/shared/core/, docs/specs/import-export/, docs/specs/transactions/, apps/money-tracker/]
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
  - The workers of ARCH-08 use this skill for every slice (T-118).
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
- **`segment-imports` allow-list (T-72). Closed in PR 2: yes.** With both reference slices merged, decide whether the Allowed column of the §3 external-imports table becomes a complete allow-list for `ui`, `api` and `model`; until then `slice-boundaries/segment-imports` enforced only the Forbidden column.

## Outcome of PR 1 (2026-12-23): 07a and 07b

The skills (07c) are PR 2, below.

- **Before the slices:** the six findings of the review of #174 (listed in the ARCH-06 card), the owner's decisions T-116, T-118 and T-119, and the move of `ActionErrorMessage` to `entities/session` (T-117; it fits the contour without a change of a rule).
- **07a — `transactions-export`:** `ui/ExportMenu`, `api/create-export-transactions-action`, `model/export-filter-query`, `model/export-result`; binding `packages/app-shell/src/server-actions/transactions-export.ts`; namespace `transactionsExport`, which replaces two copies of the same keys; the baseline of the export in `docs/specs/import-export/spec.md`.
  - DEBT-05 #13: `ExportedFile` of the port carries `isTruncated`. `EXPORT_TRUNCATED_HEADER` moved from `config` to `core`, because an adapter imports `core` only; `apps/api` changes its import and nothing else. The uk text got a full stop at its end, like every other message.
  - DEBT-05 #12: the object URL lives 40 seconds after the click.
- **07b — `transaction-delete`:** `ui/TransactionRowActions`, `api/create-delete-transaction-action`; binding `packages/app-shell/src/server-actions/transaction-delete.ts`; namespace `transactionDelete`; the baseline of the delete in `docs/specs/transactions/spec.md`.
  - The function slot `renderRowActions` works: the page, `TransactionListServer`, `TransactionList` and `TransactionCard` are server components.
  - DEBT-05 #2: the last page is counted with the type, the category and the text search of the view. The redirect also keeps the text search; before, a delete in a searched list dropped it, so the counted page would belong to another list.
- Limits: 182 → 175. `packages/features` has no suppression and no limit above zero.

### T-40 verdict: positive

Passing the bound action down as a prop is acceptable. What it costs, counted in the two slices:

| | `transactions-export` | `transaction-delete` |
|---|---|---|
| Components the action passes through before the one that uses it | 0 (page → `ExportMenu`) | 0 (page → `TransactionRowActions`, inside the slot) |
| Components that forward the slot | — | 3 (`TransactionListServer`, `TransactionList`, `TransactionCard`) |
| Props these components lost in return | — | 5 in `TransactionList`, 6 in `TransactionCard` |
| Extra files | 2: the binding (10 lines) and its test | 2: the binding (10 lines) and its test |
| Pages that import the binding | 2 | 1 |

- The slot is not a cost of T-40: the ban on cross-slice imports needs it with any way of getting the ports.
- In return the component tests mock no module of their slice, and the test of an action needs no mock of the composition root.
- The deepest case still ahead is the delete of a category in ARCH-08: page → `CategoryListServer` → `CategoryTree` → `DeleteCategoryDialog`, two components that only forward. The surfaces of ARCH-09 add one step to each. Both are bearable; if a slice needs four, use a slot there and do not reopen T-40.
- A function slot works only between server components. A slice that turns the list or the card into a client component has to take ready elements.

### Found and left

- The export ignores the text search of the list, because the API has no `search` parameter for it. A searched list is exported without the search. It was so before. DEBT-05 #29.
- After an export the keyboard focus is on the page, not on the button. DEBT-05 #30.
- The `segment-imports` allow-list (follow-up above) was left for PR 2.

## Outcome of PR 2 (2026-12-23): 07c

- **`docs/ai/knowledge/slice-migration.md`**: procedure, plan template, server actions, slots, message keys, baseline spec, debt, clean clone check, conflicts between parallel slices, and what went wrong in the two reference slices.
- **`feature-slice` skill** with `templates.md`, and **`slice-migration` skill**, which leads through the knowledge page.
- **Dry run.** A dummy slice `transaction-pin` was generated from the templates: lint, type-check, `lint:arch`, `i18n:parity` and its tests were green, and its tests failed under mutation. It was deleted. The first run failed on a missing mock of `i18n-navigation` in the component test; the template and the page have it now.
- **T-72:** the Allowed column of §3 is a complete allow-list for all four segments. No limit changed.
- **Rule paths** (found in the reviews of #174 and #183). `.claude/rules/i18n.md` and `.claude/rules/next-navigation.md` named only `packages/{shell,widgets}`, so neither loaded for a slice. Both cover `packages/entities` and `packages/features` now.
- Check 2 of the `afk-code-reviewer` skill lists the `BackendApi` port under the rules that CI decides.
- **Human gate.** The owner looks at the two reference slices in this PR. The owner's remarks on them are answered in this PR too, and a remark that changes the shape also changes the templates.
