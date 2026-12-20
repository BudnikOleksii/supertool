---
id: ARCH-06
title: Wave 3 — entities (period, category, transaction, session)
workstream: WS3
status: todo
depends_on: [ARCH-04, ARCH-05]
touches: [packages/entities/, apps/money-tracker/src/ (consumers)]
size: M
human_gate: false
---
## Goal
Give the domain concepts that two or more slices use one home in `@supertool/entities` (one slice per directory) so features stop duplicating domain types, rules and shared reads.

## Context
- `docs/architecture/target-architecture.md` §3 (entity segments `ui`, `api`, `model`, `lib`), §4 "Entities"; `docs/architecture/inventory.md` rows targeting `@supertool/entities`.
- Decisions: T-40 (readers take the port as a parameter), T-42 (`session` carries no Money Tracker knowledge), T-43 (entity list).
- `_sources/arch-2-approach.md` "Розв'язання доменних вузлів: Шар entities/*"
- `_sources/arch-3-migration-plan.md` waves 10, 15–17, including the advice to pull entities forward so new features can be written legally

## Sub-tasks (06a first, then parallel, one per entity)
- **06a — skeleton**: the `@supertool/entities` package, its `package-boundaries` entry, and `AGENTS.md` + `CLAUDE.md`.
- **06b — period**: the month model (`period.ts`), the period label, the period search-param names (`model`); first-run auto-fit — `resolve-default-period` + `fetch-latest-transaction-date` (`api`).
- **06c — category**: the two-level hierarchy helpers and the label lookup (`model`), the `fetch-category-list` reader (`api`), the two-pane `CategoryPicker` (`ui`, own message namespace per T-49).
- **06d — transaction**: the type constants, the transactions-list URL contract (search-param names, redirect-query builder) (`model`), the date display helper (`lib`), the shared `fetch-transactions` reader (`api`).
- **06e — session**: the profile type and the `fetch-profile` / `fetch-profile-locale` readers (`api`).

## Rules
- Entities import only `shared`. No cross-entity imports and no `@x`: where a transaction row needs a category label, the composing feature passes it in.
- An entity holds types, pure rules, shared **reads** and UI atoms. No mutation, no orchestration, no store.
- A reader is `(api, params) => …` with `import 'server-only'`; it never imports `app-shell`.
- Money stays a string end to end (D1). There must be no `number` amounts. Add a fixture or test that proves it.

## Acceptance criteria
- Gates, e2e and fixtures are green.
- Existing consumers read from entities. Legacy duplicates are deleted, or recorded in a debt table with an owner card.
