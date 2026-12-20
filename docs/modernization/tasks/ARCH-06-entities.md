---
id: ARCH-06
title: Wave 3 — entities (transaction, category, session/user, period)
workstream: WS3
status: todo
depends_on: [ARCH-04]
touches: [packages/entities/]
size: M
human_gate: false
---
## Goal
Give the domain nodes one home in `@supertool/entities` (one slice per directory) so features stop duplicating domain types and mappers.

## Context
- ARCH-01 doc → entities
- `_sources/arch-2-approach.md` "Розв'язання доменних вузлів: Шар entities/*"
- `_sources/arch-3-migration-plan.md` waves 10, 15–17, including the advice to pull entities forward so new features can be written legally

## Sub-tasks (parallel, one per entity, after the package skeleton is created)
- **06-skeleton**: the `@supertool/entities` package, its `package-boundaries` entry, and `AGENTS.md` + `CLAUDE.md`.
- **06-transaction**: types (from the API contract), mappers, money formatting display atoms (`Amount`), and grouping by date.
- **06-category**: hierarchy (two-level), lookup helpers, the category chip/icon.
- **06-session**: the current user and session shape that features read through the auth port.
- **06-period**: the month/period model used by the URL search params (period auto-fit logic, if it is domain logic).

## Rules
- Entities import only `shared`. No cross-entity imports unless ARCH-01 allows a specific edge.
- Money stays a string end to end (D1). There must be no `number` amounts. Add a fixture or test that proves it.

## Acceptance criteria
- Gates, e2e and fixtures are green.
- Existing consumers read from entities. Legacy duplicates are deleted, or recorded in a debt table with an owner card.
