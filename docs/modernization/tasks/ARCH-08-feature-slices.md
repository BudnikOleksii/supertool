---
id: ARCH-08
title: Wave 4 — migrate the 12 remaining feature slices (parallel, one slice per agent)
workstream: WS3
status: todo
depends_on: [ARCH-07, ARCH-03]
touches: [packages/features/src/<slice>/, packages/app-shell/src/server-actions/, apps/money-tracker/src/app/[locale]/<route>/, apps/money-tracker/src/actions/, apps/money-tracker/messages/, packages/widgets/ (legacy; auth unit), docs/specs/<capability>/]
size: XL
human_gate: false
---
## Goal
Move every user scenario out of `apps/money-tracker` route folders, `src/actions/`, `src/components/` and the legacy `packages/widgets` into `@supertool/features/src/<slice>`.

## How to run this
This card is a **container**. Before it starts, split it into one card or GitHub issue per slice, using the list below. Each slice is one agent and one PR, done with the `slice-migration` skill.

This is the **pilot backlog for SDD-05**. When the team-lead role is ready, each slice becomes a `story` issue with `Blocked by` edges.

## Slice list (T-43; per-file mapping in `docs/architecture/inventory.md`)
`transactions-export` and `transaction-delete` are done by ARCH-07.

**Group 1 — leaves (parallel):**

| Slice | Capability (spec file) | Main sources today | Needs |
|---|---|---|---|
| `period-select` | `transactions` | `src/components/month-navigator` | entities/period |
| `bulk-delete` | `transactions` | `src/components/bulk-delete`, `actions/bulk-delete-transactions` | entities/transaction; strict context (T-53) |
| `transaction-form` | `transactions` | `transactions/components/transaction-form`, form schema, `actions/{create,update,fetch}-transaction`, `redirect-to-transaction-month` | entities/transaction, category (`CategoryPicker`), period |
| `transactions-import` | `import-export` | `src/components/transaction-import`, `transactions/import/components`, `hooks/use-import-flow`, `utils/transaction-import`, preview/execute actions | exposes an embeddable flow for onboarding |
| `categories-manage` | `categories` | `categories/components`, form schema, create/update/delete actions | entities/category |
| `analytics` | `dashboard` | `dashboard/components/*`, five `fetch-*` analytics readers, `parse-dashboard-search-params` | entities/period, transaction |
| `profile` | `settings` | `settings/components/profile-form`, `actions/update-profile`, `actions/update-locale` | entities/session |
| `delete-account` | `settings` | `settings/components/delete-account-section`, `actions/delete-account` | `ServerSession` port |
| `auth` | `auth` (+ `settings` for change-password) | `packages/widgets` (three forms, schema, error-key map) | `AuthGateway`; deletes the legacy `packages/widgets` |

**Group 2 — needs group 1 slots (parallel, after their blockers):**

| Slice | Capability (spec file) | Main sources today | Needs |
|---|---|---|---|
| `transactions-list` | `transactions` | `transactions/components/{transaction-list*,transaction-card,transaction-filters,transaction-pagination,transaction-empty-state,transaction-error}`, list search-param parsing | slots filled with `bulk-delete` and `transaction-delete` |
| `transactions-by-category` | `transactions` | `transactions/by-category/**/components`, `actions/fetch-transactions-by-category` | slot filled with `bulk-delete` |
| `onboarding` | `onboarding` | `onboarding/components`, complete-onboarding, assign-default-categories, update-default-currency | slot filled with the `transactions-import` flow |

## Rules for every slice PR
- Follow `docs/ai/knowledge/slice-migration.md`: inventory + mapping in the PR description, no behaviour change, and legacy deleted in the same PR.
- **Server functions (T-40).** Readers and action factories go to the slice's `api/` segment and take ports as a parameter; the `'use server'` binding goes to `app-shell/src/server-actions/<slice>.ts`; bound actions reach the client leaf as props. Mutations still return `ActionState` and still call `revalidatePath`.
- **No cross-slice import.** Where today's code imports another scenario (card → checkbox, card → row actions, onboarding → import flow), the slice exposes a slot and the composing page fills it. Until ARCH-09 the composer is the legacy route file in the app (`legacy-app` may import every layer).
- **Segments** in the direction `ui → api → model → lib` (T-47); only the segments the slice needs.
- **Messages (T-49).** The slice's keys move into its own namespace, in both locales. en/uk parity must hold.
- **Baseline spec (T-56).** The PR writes the behaviour it migrates into `docs/specs/<capability>/spec.md` (the capability column above), unchanged, in the format of `docs/sdd/spec.md` §9.1; every scenario names a test that exists after the PR.
- **Knowledge delta.** Update `packages/features/AGENTS.md` (and the architecture doc if the slice deviates from it), or state `Knowledge delta: none` (`docs/sdd/spec.md` §9.4).
- Debt (reading an old source not yet migrated) is recorded in the "Debt by slice" table.
- The e2e suite is green. Do visual QA in both themes for any UI change.
- One UI-QA agent at a time on `:3000`; take a dev-server lock when you run in parallel.

## Acceptance criteria (container)
- `apps/money-tracker/src/actions/`, `src/components/`, `src/hooks/` and the route `components/` folders are empty or deleted; the legacy `packages/widgets` is deleted.
- `features/**` has zero suppressions.
- Every capability of T-56 has a `docs/specs/<capability>/spec.md` covering the migrated behaviour, and every scenario has a test.
- Every debt row is closed or has an owner card.
