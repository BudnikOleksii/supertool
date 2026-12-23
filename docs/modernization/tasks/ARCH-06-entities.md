---
id: ARCH-06
title: Wave 3 — entities (period, category, transaction, session)
workstream: WS3
status: done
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

## Carried-over debt (from DEBT triage)
Moved here by the triage of 2026-12-21 (T-66). Each line is an acceptance item of the sub-task or slice named: fix it with a test while the code is moved, or close it with a one-line reason in the DEBT card. The full text of an item is in its DEBT card.

**06b — period**
- DEBT-05 #15 — the `period` and date-range params have no far-future or far-past bound.
- DEBT-05 #22 — `getPeriodFromDate` turns a malformed or empty API date into the current month; the branch is untested.
- DEBT-03 #7 (register, moves with the code) — `getCurrentPeriod()` reads the server-local timezone.

**06c — category**
- DEBT-05 #5 — `CategoryPicker` cannot select a third-level category (latent: seed data is two-level).
- DEBT-05 #6 — `CategoryPicker` keyboard polish: Home/End/typeahead, arrow wrap, ArrowDown on the closed trigger.
- DEBT-05 #7 — the picker-open visual-QA matrix (light/dark × 390/desktop) was never completed.
- DEBT-01 #4 — the `fetch-category-list` reader lands here; its error handling comes from ARCH-05 (05c).

## Outcome (2026-12-22, one PR)

- **06a, 06e:** `packages/entities` (`@supertool/entities`) with the slice `session`: `Profile`, `fetch-profile`, `fetch-profile-locale`. The client entry `fetchSignedInLocale` is a server action in `packages/app-shell/src/server-actions/session.ts`.
- **06b — period:** the month model, the label, the search-param names, `resolve-default-period` and `fetch-latest-transaction-date`.
- **06c — category:** the hierarchy helpers, the label lookup, `fetch-category-list` and `CategoryPicker` with its own namespace `category` (T-49) and stories.
- **06d — transaction:** the type constants, the URL contract of the lists, `format-transaction-date` and `fetch-transactions`. A test proves that the amount stays the string of the API.
- The legacy files are deleted; there is no duplicate to record.
- A reader takes the member of `BackendApi` that it calls and the locale, and catches with `toReadFailure(error, locale)` (T-114).
- A test in a `lib` segment may import `vitest` (`slice-boundaries/segment-imports`); the code of `lib` is as strict as before.
- Limits: 184 → 182.

### Behaviour changes

- **The month navigator and the dashboard range are bounded:** January 2000 to December of next year (T-115, owner, DEBT-05 #15). A URL outside the bounds opens the default month. A stepper at the edge is `aria-disabled`, so it keeps the focus.
- **A malformed date of the latest transaction** fails the page and does not show the current month (DEBT-05 #22).
- **Category picker, keyboard** (DEBT-05 #6): ArrowDown opens it, the arrows wrap, Home, End and typeahead work.
- **Category picker, layout** (DEBT-05 #7): from 768 px the panel is at least 22rem wide and stays on the screen; long names get an ellipsis; the focus ring is fully visible.
- **Category picker, state** (DEP-02-F2): no effect sets the active category. The three behaviours it carried are tested: the panel opens on the category of the selected value, it follows a value changed from outside, and a reopened panel forgets the category that was only looked at.
- **A session cookie that cannot be sent** fails the call of the port, not the creation of the ports.

### Left as is

- **DEBT-05 #5 is open and is not latent:** the API and the category form allow a third level that the picker cannot select. The owner decided on 2026-12-22 that there is no third level (T-116); ARCH-08 PR D builds it.
- A transaction dated outside the bounds cannot be opened through its month (T-115). Since ARCH-07 the transaction form does not create one (T-119); CSV import still can.
- When the read of the latest transaction fails, the default month is still the current month, as before.
- The picker trigger is a button with a fixed `aria-label`, so a screen reader is not told the selected value. A select-only combobox would fix it; it changes the selectors of the tests.
- The period bounds of the transaction lists have no spec yet; e2e covers them. `docs/specs/transactions/spec.md` exists since ARCH-07, and the requirement comes with `period-select` (ARCH-08 PR A).

### Review after the merge (2026-12-22), fixed in ARCH-07 PR 1

| # | Finding | Fix |
|---|---|---|
| 1 | The test "joins letters typed quickly" could not fail: "c" alone already found "Cafe". The scenario in `docs/specs/categories/spec.md` had the same data | "Cafe" and "Clothes", typed "c", "l", in the test and in the scenario |
| 2 | The transaction form saved a date outside January 2000 to December of next year, and then no list could show the row | The form rejects it on create and on edit (T-119); requirement in `docs/specs/transactions/spec.md` |
| 3 | Space inside a typed search of the category picker selected an option: "eating o" picked at the space | Space is a character while a search runs; two scenarios in `docs/specs/categories/spec.md` |
| 4 | The test of ArrowRight checked only that the focus is in the list, the spec says the first option | It asserts the first option |
| 5 | The date fields of the dashboard did not show the bounds: a date in 1999 reset both dates without a message | `min` and `max` on both fields, the maximum from the server |
| 6 | `redirect-to-transaction-month.ts` cut the month out of the date itself | It calls `getPeriodFromDate` |

### Follow-ups for a PR that needs the owner's approval anyway

Both are done in ARCH-07 PR 2.

- `.claude/rules/i18n.md`: `paths` and the sentence about the namespace constant do not name `packages/entities`.
- `.claude/skills/afk-code-reviewer/SKILL.md` still tags hard rule 2 as review only; the root `AGENTS.md` has `[ci: arch-contour]`.
