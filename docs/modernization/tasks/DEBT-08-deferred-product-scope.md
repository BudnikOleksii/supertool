---
id: DEBT-08
title: Carried-over product scope and process agreements from the BMAD backlog
workstream: backlog
status: todo
depends_on: [SDD-05]
touches: [docs/modernization/]
size: S
human_gate: true
---
## Goal
Keep the product scope that BMAD deferred ("tracked, not dropped") and the process agreements of the last retro visible after BMAD is retired. Nothing here is committed work; each row needs a product decision.

## Context
- Carried over by AI-03. Sources (archived, read-only): `docs/history/bmad/planning-artifacts/epics.md` ("Deferred — future epics"), `docs/history/bmad/planning-artifacts/reference-parity-gap-backlog.md` (RP ids), `docs/history/bmad/implementation-artifacts/tech-debt-transaction-date-to-timestamptz.md`, `docs/history/bmad/implementation-artifacts/epic-7-retro-2026-07-05.md`.
- Depends on SDD-05: after the team-lead role works, accepted rows become GitHub `story` issues (decision T-21) and this card is closed.

## Human gate
Every row is a product decision for the human: build, defer again, or drop.

## Deferred product scope
| # | Item | Ids | Notes |
|---|---|---|---|
| 1 | Recurring transactions: schema, CRUD, pause/resume, status filter, bulk delete, `@nestjs/schedule` processor. The largest missing parity feature. | RP-F6, RP-B5, RP-B7 | Scoped at day granularity unless row 4 is done first. |
| 2 | Budgets (the reference has only a stub, so real budgets exceed parity) and an audit log (table + global mutation interceptor). | RP-F11, RP-B8 | — |
| 3 | Redis: Redis-backed rate limiting, and Redis instead of the in-memory analytics cache. Deferred for the single-instance PoC. | RP-B4, RP-D7 | Reopens together with DEBT-03. |
| 4 | Transaction `date` → `timestamptz`. Deferred on 2026-06-16; the note lists the triggers (intra-day analytics, due-at-time recurring, import fidelity) and the scope (schema, migration, seed, analytics SQL, DTOs, client). Until then: the import drops the source time of day, and the time-of-day picker stays out of the transaction form. | RP-D5, part of RP-F9 | Read the tech-debt note before deciding. |

## Process agreements from the last retro (input for SDD-01 / SDD-05)
These held for seven epics. Keep them in the `afk` role design, or drop them on purpose.

| # | Agreement |
|---|---|
| 5 | A change that touches the API contract states and verifies its drift class (`git status --porcelain packages/shared/src/generated`: no-op, additive-only, or real regeneration). |
| 6 | UI QA runs on a known database baseline: check which checkout serves `:3000`, capture on the clean seed, restore the baseline after captures that mutate data. |
| 7 | Divergences from the spec that need the operator's confirmation are listed in the PR description as a checklist. |
| 8 | Sensitive surfaces (auth, delete, import) get a dedicated integration test. |
| 9 | A change that relies on a library default asserts the observed default of the pinned version. |
| 10 | When acceptance criteria name specific visual-QA captures, produce that set or amend the criteria in the record. Also check evidence completeness when recovering a crashed agent's work. |
| 11 | Every deferred item gets a named owner or trigger when it is recorded. |

## Acceptance criteria
- Rows 1–4 each have a recorded decision; accepted ones exist as cards or `story` issues.
- Rows 5–11 are either reflected in the SDD framework spec or explicitly dropped there.
