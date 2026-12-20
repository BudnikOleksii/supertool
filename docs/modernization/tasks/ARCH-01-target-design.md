---
id: ARCH-01
title: Target architecture for supertool — mapping, package map, decisions
workstream: WS3
status: done
depends_on: []
touches: [docs/architecture/, docs/modernization/decisions.md, docs/modernization/workstreams/ws3-architecture.md]
size: M
human_gate: true
---
## Goal
Produce one approved document, `docs/architecture/target-architecture.md`. It applies the pdfaid architecture to supertool and replaces `docs/history/bmad/planning-artifacts/architecture.md` as the "pattern authority". Every later ARCH card implements this document.

## Context
- `workstreams/ws3-architecture.md`: the draft mapping. This card finalizes it.
- `_sources/arch-2-approach.md`, especially "Цільова структура", "Ключові проєктні рішення" (ports, shared, entities, ui, contexts, features, widgets, surfaces, app-shell, apps), "Деталі реалізації" and "Правила щоденної роботи".
- pdfaid `docs/ai/knowledge/target-architecture.md` and `feature-slice-templates.md`, read through `gh api`.
- The old architecture: `docs/history/bmad/planning-artifacts/architecture.md` (archived by AI-03).
- Decisions: T-15 (no Effector), T-16 (generated client split), T-19 (pdfaid = example only), T-24 (API: lint-enforced layering only).

## Steps
1. **Inventory.**
   - List every frontend file by its target layer, slice and segment. Put the table in an appendix; tooling may generate it.
   - Grep the actual vendor usage to confirm the adapter list: `process.env`, cookies, localStorage, the better-auth client, the hey-api client, `next/headers`, `next/navigation`.
2. **Write the doc.**
   - Layers and the package map, with `@supertool/*` names.
   - The allowed edges.
   - Segment rules and the public-API convention (`slice/segment/file`, no barrels).
   - The ports list with their interfaces sketched.
   - The adapters list.
   - Where Next.js imports are allowed.
   - Where server actions live.
   - State rules (T-15): no Effector; client state in React state, URL search params and RHF; zustand only when genuinely needed and only in `model`; what else `model` contains.
   - Error model (`AppError`).
   - Contexts (`createStrictContext`).
   - i18n placement: message namespaces per slice/surface.
   - Testing per segment.
   - Deviations from canonical FSD, each written as "canon says A; we do B because C".
3. **List the final waves**, with units per wave. Re-cut ARCH-04..ARCH-10 if needed and update their cards.
4. **List the lint rules** ARCH-02 must implement: one row per invariant, with its fixture names.

## Human gate
The human approves the doc before ARCH-02 starts.

## Acceptance criteria
- The doc is merged. CLAUDE.md and AGENTS.md point at it as the pattern authority.
- The decisions are closed in `decisions.md`.
- The ARCH-02..10 cards are updated to match.

## Follow-ups
- `AGENTS.md` does not exist yet, so only `CLAUDE.md` points at the doc; the `AGENTS.md` pointer is recorded as a follow-up in AI-04.
- O-15 (raised as OPEN-Q17 in the doc §15): which capability specifies the behaviour of the `app-frame` widget. Blocks only the baseline spec of ARCH-09 `09a`.
- Out-of-scope findings were recorded as Follow-ups in ARCH-04 (unused `noop.ts`, duplicated `currency-option-list.ts`) and ARCH-05 (dead `create-browser-api-client.ts`, hey-api single-output-directory spike).
