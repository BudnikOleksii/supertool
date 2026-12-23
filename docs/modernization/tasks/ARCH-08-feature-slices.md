---
id: ARCH-08
title: Wave 4 — migrate the 12 remaining feature slices (seven PRs)
workstream: WS3
status: done
depends_on: [ARCH-07, ARCH-03]
touches: [packages/features/src/<slice>/, packages/app-shell/src/server-actions/, apps/money-tracker/src/app/[locale]/<route>/, apps/money-tracker/src/actions/, apps/money-tracker/messages/, packages/widgets/ (legacy; auth unit), docs/specs/<capability>/]
size: XL
human_gate: false
---
## Goal
Move every user scenario out of `apps/money-tracker` route folders, `src/actions/`, `src/components/` and the legacy `packages/widgets` into `@supertool/features/src/<slice>`.

## How to run this
This card is a **container**. Workers of the orchestrator session run it in seven PRs, not the afk team lead (T-118, owner 2026-12-22). Each PR is one worker and one branch, done with the `slice-migration` skill:

| PR | Slices | Starts after |
|---|---|---|
| A | `period-select`, `bulk-delete`, `transaction-form` | ARCH-07 PR 1 |
| B | `transactions-import` | ARCH-07 PR 1 |
| C | `analytics` | ARCH-07 PR 1 |
| D | `categories-manage`, `profile`, `delete-account` | story 10b |
| E | `auth`; deletes the legacy `packages/widgets` (risky path: the PR needs `approved`) | ARCH-07 PR 1 |
| F | `transactions-list`, `transactions-by-category` | A, story 10b |
| G | `onboarding` | B |

- At most three workers at a time. A, B and C go first, right after ARCH-07 PR 1 is merged; they do not wait for the skill (07c).
- PR D also builds T-116, which changes `apps/api`: agree its merge with the session that runs the stories.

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

**Result (2026-12-23):** met by the seven PRs, with one exception to the first line. The components of the landing page stay in the route folder, because they are the surface `landing` of ARCH-09 and not a slice, and so does `src/components/read-failure-alert`, which only the routes use. `src/actions/` and `src/hooks/` are gone.

## Carried-over debt (from DEBT triage)
Moved here by the triage of 2026-12-21 (T-66). Each line is an acceptance item of the sub-task or slice named: fix it with a test while the code is moved, or close it with a one-line reason in the DEBT card. The full text of an item is in its DEBT card.

**`period-select`**
- DEBT-05 #4 — `MonthNavigator` computes next/prev from the render-time `period`; add a pending-navigation guard.

**`bulk-delete`**
- DEBT-05 #8 — the over-cap select-all path is unreachable at page size 50, and `onOverCap` fires inside a `setState` updater.
- DEBT-05 #9 — Escape during an in-flight delete drops the total-failure feedback.
- DEBT-05 #10 — **remove the "re-select failed ids" path** (T-68): the API returns only permanent `NOT_FOUND`.
- DEBT-05 #11 — `BulkDeleteContext.ts` naming and the aliased re-export in `types.ts`; settled by the private context of T-53.

**`transaction-form`**
- DEBT-05 #1 — create/edit redirects keep only `period` and an approximate `page`, not the active filter and sort.
- DEBT-05 #3 — the edit-mode page jump ignores the same-date `id` tiebreaker.

**`transactions-import`**
- DEBT-02 #14–#23 — the ten import-page UI findings (drag-over flicker, MiB/MB copy, result-panel copy, hidden file input, window-level drop guard, `preventDefault` while disabled, list keys, the dot-only file name, the in-flight guard, untested branches).

**`categories-manage`**
- DEBT-05 #5 — a user can create a third category level that the picker cannot select. Owner decision (T-116): there is no third level.
  - The API rejects a parent that is itself a subcategory, on create and on update.
  - The API rejects the move of a category that has children under a parent.
  - The form does not offer subcategories as parents.
  - Third-level rows that exist stay as they are.
- DEBT-01 #13 — `category-form-schema.ts` omits the `NAME_MAX_LENGTH` bound.

**`analytics`**
- DEBT-05 #16 — the trend chart renders a permanent blank placeholder when a CSS token read returns empty; no render test.
- DEBT-05 #17 — `grid` and `outline` map to the same token in `CHART_COLOR_TOKENS`.
- DEBT-05 #18 — the trend tooltip picks the series by translated name and falls back to a float; match on `dataKey` and use the string amount.
- DEBT-05 #19 — `formatMonthLabel` yields "Invalid Date" ticks for a malformed month.
- DEBT-05 #20 — clearing one date input resets both bounds.
  - Same inputs, seen in ARCH-06: every change navigates, so a year typed digit by digit falls back to the default month before it is complete.
- DEBT-05 #21 — over-keyed trend `Suspense`; no `NO_CURRENCY` guard in recent transactions; possible tooltip clipping at 390px; `Number()` coercion of string amounts in `DashboardSummary`.

**`profile`**
- DEBT-01 #12 — a legacy user row with an empty `first_name` cannot save a locale-only or currency-only change.
- DEBT-01 #13 — the settings schema omits the `NAME_MAX_LENGTH` bound.

**`delete-account`**
- DEBT-04 #7b — the Enter-key confirm path has no `isPending` guard.

**`auth`**
- DEBT-01 #3 — double-submit window: the button disables only after async validation.
- DEBT-01 #8 — **capture the sign-up locale** (T-68). Touches `apps/api/src/auth/**`, a risky path: the PR needs the `approved` label.
- DEBT-01 #9 — `ChangePasswordForm`: a stale success alert and form-level error survive a failed re-submit.
- DEBT-01 #10 — `ChangePasswordForm` test gaps (second submit; passwords never echoed or logged).
- DEBT-01 #13 — the auth form schema omits the `NAME_MAX_LENGTH` bound.

**`transactions-list`**
- DEBT-04 #7g — the clear-search link's target query and the variant choice in `TransactionListServer.tsx` are untested.

**`transactions-by-category`**
- DEBT-05 #14 — empty-state copy, no income/expense indicator, an empty expand affordance for a childless category.
- DEBT-05 #5 — the accordion shares the one-child-level limit of the picker. No third level can appear after T-116 (PR D), so the limit stays; close the item with that reason.

## Outcome of PR A (2026-12-23): `period-select`, `bulk-delete`, `transaction-form`

- **`period-select`:** `ui/MonthNavigator`; namespace `periodSelect`, moved out of `navigation`.
  - DEBT-05 #4: the navigator shows the target month at once (`useOptimistic`) and counts the next step from it. A double click moves two months.
  - The uk label shows «Грудень 2024 р.» and no longer «Грудень 2024 Р.»: `formatPeriodLabel` starts the month name with a capital letter, and the CSS rule that did it to every word is gone.
- **`bulk-delete`:** `ui/BulkDeleteProvider`, `ui/TransactionSelectCheckbox`, `api/create-bulk-delete-transactions-action`, `model/selection`; binding `packages/app-shell/src/server-actions/bulk-delete.ts`; namespace `bulkDelete`, which takes the last `errors` keys out of `transactionsPage`.
  - The lists take the selection through two slots, `renderSelectionArea` and `renderSelect`; the pages fill them. PR F moves the lists with the slots.
  - DEBT-05 #8, #9, #10, #11: see the DEBT card. After an answered delete nothing stays selected (T-68). A request that failed as a whole keeps the selection, so the user can try again.
- **`transaction-form`:** `ui/TransactionForm`, two action factories, `api/fetch-transaction`, `api/redirect-to-saved-transaction`; binding `packages/app-shell/src/server-actions/transaction-form.ts`. The namespace `transactionForm` existed before.
  - DEBT-05 #1: the links to the form carry the type, the category, the text search and the sort of the list, and a save returns to them.
  - DEBT-05 #3: the redirect reads the pages of the view until one holds the saved row, instead of counting rows by date. It costs one read for each page before the row.
- Limits: 175 → 158.

### Found and left

- "Cancel" in the form goes to the plain list and drops the view. So does the redirect of the edit page when the transaction is gone. **Done in PR F.**
- A row that the filters of the view hide is saved, but the user does not see it: the first page of the view opens, without a word about it. **Open, see PR F.**
- A selected row that is deleted with its own button stays in the count of the selection. **Done in PR F.**
- After a bulk delete that deleted nothing, the rows that are gone stay in the list until the next load. **Done in PR F.**

## Outcome of PR B (2026-12-23): `transactions-import`

- The slice has two public components: `ImportFlow`, which a host embeds, and `TransactionsImport` for the import page. The onboarding step of the app renders `ImportFlow` and keeps its own report.
- For PR G: the callbacks of `ImportFlow` cannot come from a server component. The slot of the `onboarding` slice therefore needs a small client component of the page (later of the surface) that passes `onImported` and `onPendingChange`.
- DEBT-02 #14 to #19 and #21 to #23 are fixed, #20 is closed with a reason. The import engine did not change.

## Outcome of PR C (2026-12-23): `analytics`

- **Slice:** the filter bar and the six cards of the dashboard, the five `fetch-*` readers and the parsing of the URL moved to `packages/features/src/analytics/`. The page stays in the app as the composer and passes `backendApi.analytics` to the cards; a read-only slice needs no binding in `app-shell`.
- **Messages:** namespace `analytics`; `dashboardPage` keeps only the title of the page. The baseline is in `docs/specs/dashboard/spec.md`.
- **Debt:** DEBT-05 #16–#21 are fixed; the clipping of the tooltip (part of #21) does not happen and is closed. The verdicts are in the DEBT-05 card.
- **A typed date** (#20) applies when it is complete and inside `min` / `max`. Until then the field keeps what is typed, and it returns to the shown range when the focus leaves it. A bound that is missing in the URL comes from the month of the other bound; a malformed one still falls back to the default month (T-115).
- **A second change before the first one has loaded** builds on it, like the steps of `MonthNavigator` (`useOptimistic`); before, the first change was lost.
- **Order of the stylesheets:** every override of a `@supertool/ui` class in the slice has the double class now (the radius of the skeletons, the padding of the empty cards). The weight of the category in "Recent transactions" never won over `Typography`; it is removed.
- `recharts` moved from the app to `packages/features`. Limits: 137 → 125.

### Found and left

- The message of an empty card has two heights: "By category" and "Daily spending" are taller than the other four. Before the move this came from the order of the stylesheets, and the order moved with PRs A, B and G, so that on `main` "Trend" had become tall too. The slice pins the look from before ARCH-08; one height for all is a design decision. Owner: `analytics`. Trigger: the dashboard surface (ARCH-09), or the next visual change of the cards, whichever is first.
- In Ukrainian the tooltips of the charts show "грн" and the cards "₴", because the tooltips are formatted in the browser and the cards on the server. It was so before. Owner: `formatAmount` in `@supertool/core`. Trigger: the next change of the currency format, or the dashboard surface (ARCH-09).
- `formatDayLabel` of the daily chart has no guard for a malformed date, unlike the month of the trend; the API sends calendar dates only. Owner: `analytics`. Trigger: the next change of `DashboardDailySpending`.

## Outcome of PR F (2026-12-23): `transactions-list`, `transactions-by-category`

- **`transactions-list`:** `ui/TransactionListServer`, `ui/TransactionFilters`, `ui/TransactionPagination`, `ui/TransactionListSkeleton` and six files of `model/`; namespace `transactionsList`. The slots `renderSelectionArea`, `renderSelect` and `renderRowActions` stayed as they were.
  - DEBT-04 #7g: `model/get-empty-state` chooses the text and the target of the clear link.
  - The filters write to the URL on top of the change that still loads (`useOptimistic`, as in `period-select`), so a filter no longer drops a search on its way and the other way round.
  - The search field forgets only the sent texts up to the one that arrives, so an unsent text survives the arrival of every text that the field still waits for (left by the review of #191).
- **`transactions-by-category`:** `ui/ByCategoryAccordion`, `ui/CategoryDetailList`, two skeletons, `api/fetch-transactions-by-category`; namespace `transactionsByCategory`. The pagination belongs to `transactions-list`, so the detail list takes it through a third slot, `renderPagination`.
  - DEBT-05 #14: done. DEBT-05 #5: closed for the accordion, no third level can appear after T-116.
- **`transaction-form`:** the links to the form carry the month and the page too; "Cancel" and the redirect of a missing transaction return there. After a save no page is read when the type filter of the view hides the row (left by the review of #189).
- **`bulk-delete`:** the selection holds only rows of the list. The list is read again when the user closes a dialog that says that nothing could be deleted.
- **Trap, same as in PR G and PR C:** the padding of the messages (`CardContent`) got the double class. The medium weight of the category name in `TransactionCard` and `CategoryDetailList` never won over `Typography`; it is removed.
- Limits: 99 → 89.

### Found and left

- A row that the filters of the view hide is saved without a word about it (from PR A). Owner: the `transactions` surface (ARCH-09). Trigger: a product decision about what to say, before ARCH-09 builds the surface.
- When the categories cannot be read, the filter offers none and drops a valid category from the URL, and the page of a category shows a general title. Owner: the `transactions` surface (ARCH-09). Trigger: a product decision about the failed read, open since ARCH-05.
- The month navigator and the pagination start from the loaded URL, so they drop a filter or a search that is still on its way. Owner: `period-select` and `transactions-list`. Trigger: the `transactions` surface (ARCH-09), which can give the three one shared pending query.
- The export ignores the text search: DEBT-05 #29. The totals of the view by category do not stand in a column: DEBT-06 #21.

## Outcome of PR E (2026-12-23): `auth`

- **`auth`:** `ui/SignInForm`, `ui/SignUpForm`, `ui/ChangePasswordForm`, `model/auth-form-schema`, `model/get-auth-error-message-key`; namespace `auth`, before `authShared`. The forms call `usePorts().auth` in the browser, so the slice has no `api` segment and no binding.
- **`packages/widgets` is deleted.** ARCH-09 creates a new package with the same name for the layer; the rules of the contour for that layer stay.
- **Debt:** DEBT-01 #3, #9, #10 and the auth part of #13 are fixed. #8 (the locale of the sign-up) came in a second PR, because it touches risky paths: the form sends the language of the page, and the API saves it when it is a supported one.
- **Added on the way:** the three forms have `method="post"`. Without it a submit before hydration was a GET that put the password into the address.
- New baseline: `docs/specs/auth/spec.md`; the change of the password is in `docs/specs/settings/spec.md`.
- Limits: 89 → 53.

### Found and left

- The message of a failed sign-in or sign-up survives a submit that breaks a rule of a field: DEBT-06 #22.
- The server does not check the names of a sign-up: DEBT-04 #21.

## Outcome of PR G (2026-12-23): `onboarding`

- **`onboarding`:** `ui/CurrencyStep`, `ui/CategoriesStep`, `ui/StepIndicator`, three action factories, `model/onboarding-step`; binding `packages/app-shell/src/server-actions/onboarding.ts`; namespace `onboarding`. The page keeps the titles of the steps in `onboardingPage`.
- **The import is a slot:** `CategoriesStep` calls `renderImport({ disabled, onPendingChange, onImported })`. `CategoriesStepWithImport`, a client component next to the page, fills it with `ImportFlow`. ARCH-09 moves it into the `onboarding` surface.
- The card gives no debt item to this slice.
- New baseline: `docs/specs/onboarding/spec.md`, with the rule that one action runs at a time in the categories step.
- **Trap for the next slices:** moving a component changes the order of the CSS files. The page overrode the header of `Card` with a single class and lost to the design system after the move; no gate noticed, only a comparison of captures with `main`. An override of a `@supertool/ui` component needs the double class (`.claude/rules/styles.md`).
- Limits: 148 → 137.

### Found and left

- Rows 19 and 20 of DEBT-06: the mixed alignment of the card header, and the old message that stays while the next request runs. Both were there before the move.

## Outcome of PR D (2026-12-23): `categories-manage`, `profile`, `delete-account`

- **`categories-manage`:** `ui/CategoryList`, `ui/CategoryForm`, three action factories, `model/category-form-schema`, `model/category-parents`; binding `packages/app-shell/src/server-actions/categories-manage.ts`; namespace `categoriesManage`. The pages keep their titles in `categoriesPage`.
- **T-116, no third level:** the service answers 422 with the existing code, so the contract did not change. The delete path could make a third level too (`reassignChildrenToParentId` accepted a subcategory as the target, and children that have children under any target); it is closed. The import, the seed and the default categories cannot make one.
- **A running delete of a category keeps its dialog open.** A candidate of the review of #191 (a delete that ends after its dialog was cancelled acts on the next dialog) cannot happen any more. The other two are fixed too: the gap above the message, and one state update after a 422.
- **`profile`:** `ui/ProfileForm`, `api/create-update-profile-action`, `api/create-update-locale-action`, `model/profile-form-schema`; namespace `profile`.
- **`delete-account`:** `ui/DeleteAccountSection`, `api/create-delete-account-action`, `model/delete-account-form-schema`; namespace `deleteAccount`. The action gets the locale from the component.
- Debt: DEBT-05 #5, DEBT-01 #12 and #13 (without the auth schema), DEBT-04 #7b; see the DEBT cards.
- Baselines: `docs/specs/categories/spec.md` and `docs/specs/settings/spec.md`. The password change is still missing in the second one; PR E adds it with `auth`.
- Limits: 125 → 99. No `'use server'` file is left outside `packages/app-shell`.

### Found and left

- Rows 31 to 36 of DEBT-05, each with an owner and a trigger.
