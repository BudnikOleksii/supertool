---
id: DEBT-08
title: Carried-over product scope and process agreements from the BMAD backlog
workstream: backlog
status: done
issue: 244
depends_on: [SDD-05]
touches: [docs/modernization/]
size: S
human_gate: false
---
## Goal
Keep the product scope that BMAD deferred ("tracked, not dropped") and the process agreements of the last retro visible after BMAD is retired. Nothing here is committed work; each row needs a product decision.

## Context
- Carried over by AI-03. Sources (archived, read-only): `docs/history/bmad/planning-artifacts/epics.md` ("Deferred — future epics"), `docs/history/bmad/planning-artifacts/reference-parity-gap-backlog.md` (RP ids), `docs/history/bmad/implementation-artifacts/tech-debt-transaction-date-to-timestamptz.md`, `docs/history/bmad/implementation-artifacts/epic-7-retro-2026-07-05.md`.
- Depends on SDD-05: after the team-lead role works, accepted rows become GitHub `story` issues (decision T-21) and this card is closed.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- No new product feature starts before ARCH-10: each one would add code to a structure the migration is moving (T-67).
- Code facts: the recurring-transactions nav entry is a disabled stub in `AppShellSection.tsx`; rate limiting uses in-memory storage and the analytics cache is an in-process `Map`.
- **The card is `done`** since 2026-12-29: row 1 is [PRD 001](../../product/prds/001-recurring-transactions/prd.md) with the stories #369 to #377, all merged. Budgets and an audit log (row 2) come back as ideas when the owner wants them. Rows 5–11 are in `docs/sdd/spec.md` §3.3 since 2026-12-21: the code reviewer checks them as check 7.8 (`.claude/skills/afk-code-reviewer/SKILL.md`), and each row says when its finding is a must-fix (missing test, spec mismatch, the kinds of T-65) or a nit.

## Deferred product scope
| # | Item | Ids | Notes | Verdict |
|---|---|---|---|---|
| 1 | Recurring transactions: schema, CRUD, pause/resume, status filter, bulk delete, `@nestjs/schedule` processor. The largest missing parity feature. | RP-F6, RP-B5, RP-B7 | Scoped at day granularity unless row 4 is done first. | build after ARCH-10: the first product feature, through the full afk pipeline (concept → PRD → stories) (T-67) |
| 2 | Budgets (the reference has only a stub, so real budgets exceed parity) and an audit log (table + global mutation interceptor). | RP-F11, RP-B8 | — | dropped from the tracked scope: budgets and the audit log become `idea` issues when the researcher role (SDD-08) works (T-67) |
| 3 | Redis: Redis-backed rate limiting, and Redis instead of the in-memory analytics cache. Deferred for the single-instance PoC. | RP-B4, RP-D7 | Reopens together with DEBT-03. | register (trigger: the runtime becomes public or multi-instance; same as DEBT-03) (T-67) |
| 4 | Transaction `date` → `timestamptz`. Deferred on 2026-06-16; the note lists the triggers (intra-day analytics, due-at-time recurring, import fidelity) and the scope (schema, migration, seed, analytics SQL, DTOs, client). Until then: the import drops the source time of day, and the time-of-day picker stays out of the transaction form. | RP-D5, part of RP-F9 | Read the tech-debt note before deciding. | decided in PRD 001 (T-67, T-157): the date stays a `date` without a time, and "today" follows one configured time zone, `Europe/Kyiv` by default |

## Process agreements from the last retro (input for SDD-01 / SDD-05)
These held for seven epics. Keep them in the `afk` role design, or drop them on purpose.

| # | Agreement | Verdict |
|---|---|---|
| 5 | A change that touches the API contract states and verifies its drift class (`git status --porcelain packages/shared/src/generated`: no-op, additive-only, or real regeneration). | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |
| 6 | UI QA runs on a known database baseline: check which checkout serves `:3000`, capture on the clean seed, restore the baseline after captures that mutate data. | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |
| 7 | Divergences from the spec that need the operator's confirmation are listed in the PR description as a checklist. | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |
| 8 | Sensitive surfaces (auth, delete, import) get a dedicated integration test. | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |
| 9 | A change that relies on a library default asserts the observed default of the pinned version. | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |
| 10 | When acceptance criteria name specific visual-QA captures, produce that set or amend the criteria in the record. Also check evidence completeness when recovering a crashed agent's work. | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |
| 11 | Every deferred item gets a named owner or trigger when it is recorded. | keep: in `docs/sdd/spec.md` §3.3, check 7.8 of the code reviewer (2026-12-21) |

## Acceptance criteria
- Rows 1–4 each have a recorded decision; accepted ones exist as cards or `story` issues.
- Rows 5–11 are either reflected in the SDD framework spec or explicitly dropped there.
