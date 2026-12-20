---
id: ARCH-08
title: Wave 4 — migrate all feature slices (parallel, one slice per agent)
workstream: WS3
status: todo
depends_on: [ARCH-07, ARCH-03]
touches: [packages/features/src/<slice>/, apps/money-tracker/src/app/[locale]/<route>/, apps/money-tracker/src/actions/, apps/money-tracker/messages/]
size: XL
human_gate: false
---
## Goal
Move every user scenario out of `apps/money-tracker` route folders and `src/actions/` into `@supertool/features/src/<slice>`.

## How to run this
This card is a **container**. Before it starts, split it into one card or GitHub issue per slice, using the final list from ARCH-01. Each slice is one agent and one PR, done with the `slice-migration` skill.

This is the **pilot backlog for SDD-05**. When the team-lead role is ready, each slice becomes a `story` issue with `Blocked by` edges.

## Draft slice list
The final list comes from ARCH-01:

| Slice | Main sources today | Likely blockers |
|---|---|---|
| `auth` (sign-in/up forms) | `packages/widgets`, `app/[locale]/sign-in`, `sign-up` | adapter-auth |
| `transaction-entry` | `transactions/components/*entry*`, `actions/create-transaction*` | entities/transaction, category |
| `transaction-edit` (edit + delete) | `transactions/components/*edit*`, `actions/update-*`, `delete-*` | entities/transaction |
| `transactions-list` (grouped cards, filters, sort, search) | `transactions/components/*list*`, `actions/fetch-transactions*` | entities/transaction, period |
| `bulk-delete` | `src/components/bulk-delete`, `actions/bulk-delete*` | transactions-list (UI composition happens in the surface, not via import) |
| `transactions-import` | `src/components/transaction-import`, import page, actions | entities |
| `transactions-export` | export actions/components | entities |
| `category-picker` (two-pane cascade) | `transactions/components/*category*` | entities/category |
| `categories-manage` | `app/[locale]/categories/*` | entities/category |
| `analytics-summary`, `-breakdown`, `-trend`, `-top-categories`, `-daily-spending` | `dashboard/components/*`, `actions/fetch-analytics*` | period, backend port |
| `period-select` (month navigator, first-run auto-fit) | `src/components/month-navigator` | entities/period |
| `onboarding` | `app/[locale]/onboarding/*` | auth, categories |
| `profile` (first/last name), `change-password`, `delete-account` | `app/[locale]/settings/*` | adapter-auth |

## Rules for every slice PR
- Follow `docs/ai/knowledge/slice-migration.md`: inventory + mapping in the PR description, no behaviour change, and legacy deleted in the same PR.
- Server actions go to the slice's `api/` segment (per ARCH-01). The `'use server'` mutations still return `ActionState` and still call `revalidatePath`.
- Message namespaces move with the slice. en/uk parity must hold.
- Debt (reading an old source not yet migrated) is recorded in the "Debt by slice" table.
- The e2e suite is green. Do visual QA in both themes for any UI change.
- One UI-QA agent at a time on `:3000`; take a dev-server lock when you run in parallel.

## Acceptance criteria (container)
- `apps/money-tracker/src/actions/` and the route `components/` folders are empty or deleted.
- `features/**` has zero suppressions.
- Every debt row is closed or has an owner card.
