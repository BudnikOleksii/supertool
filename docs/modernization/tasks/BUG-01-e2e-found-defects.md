---
id: BUG-01
title: Fix the app defects found by the e2e suite (stale list after mutation, duplicate-email sign-up)
workstream: backlog
status: done
depends_on: [ARCH-03]
touches: [apps/money-tracker/src/, packages/widgets/src/auth/, apps/e2e/src/specs/, apps/money-tracker/messages/, pnpm-workspace.yaml, pnpm-lock.yaml]
size: M
human_gate: false
---
## Goal
The two flows that ARCH-03 had to mark `test.fixme` work, and their specs run. A user never sees a list that disagrees with the server after a successful mutation.

## Context
- Found on 2026-12-20 by the ARCH-03 worker while writing `apps/e2e`. Nothing was fixed there; the reports below are the worker's, and the causes named in them are **suspicions, not findings**. Start with a deterministic reproduction (the e2e spec, repeated), then form hypotheses.
- `apps/e2e/AGENTS.md`: how to run the suite, repeat one spec, and reset data.
- These defects existed before the modernization; no upgrade caused them. DEP-06 is bumping better-auth in parallel and reports which error code the API returns for defect 2.
- Until the `afk` bug-fixer role exists (SDD-09), this card is the tracker. After SDD-05 it becomes `bug` issues.
- Seen again on 2026-12-20 in CI on PR #67: `categories.spec.ts` › "deletes a category after confirmation" timed out waiting for "No categories yet" although it starts from a fresh navigation, and passed on re-run. So the "fresh navigation" workaround in the spec does not fully avoid defect 3, and the pre-push hook of DEP-11 can reject a push because of it. Fixing this card is now a prerequisite for a reliable pre-push gate.

## Defects

### 1. Stale list after bulk-deleting part of the visible rows
- **Repro.** Open a month with several transactions, tick two of them, press Delete in the action bar, confirm.
- **Actual.** In 8 of 35 local repeats (3 of 20 with the page fully settled first) the dialog and the action bar close, but the list keeps every row and all checkboxes stay disabled until a reload.
- **Expected.** The two rows disappear and the remaining rows are selectable.
- **Evidence.** The trace shows the `bulkDeleteTransactions` action answering `success` with the fresh list. "Select all" + delete and single-row delete passed 15 of 15.
- **Suspicion.** The pending transition in `use-bulk-delete.ts` never commits.
- **Spec.** `apps/e2e/src/specs/transactions.spec.ts` › "bulk-deletes the selected transactions" (`test.fixme`).

### 2. Duplicate-email sign-up shows a generic error
- **Repro.** Sign up with any email, sign out, open `/sign-up`, submit the same email.
- **Actual.** "Something went wrong. Please try again."
- **Expected.** "An account with this email already exists" (the message exists in both locales).
- **Suspicion.** `packages/widgets/src/auth/get-auth-error-message-key.ts` maps only `USER_ALREADY_EXISTS`, and better-auth answers with a different code.
- **Spec.** `apps/e2e/src/specs/auth.spec.ts` › "rejects a second sign-up with an email that is already registered" (`test.fixme`).

### 3. Category still shown after rename, then immediate delete
- **Repro.** Rename a category and delete it straight away.
- **Actual.** Seen once, in the first CI run of ARCH-03: the delete action answered `success` with the empty list and the page kept showing the category.
- **Expected.** The category disappears.
- **Suspicion.** The same defect as 1 (a successful server answer that the client does not commit). If the root cause of 1 is shared code, check every list that is refreshed from a server action's return value.
- **Spec.** None: the category delete spec was changed to start from a fresh navigation, so this sequence is not covered.

## Scope
- Reproduce each defect deterministically first; record the reproduction rate before the fix.
- Fix the root cause, not the symptom: no reload-after-mutation, no added waits in specs.
- Regression tests in the same change (hard rule 5): a unit or component test at the level where the cause lives, plus the e2e specs:
  - remove `test.fixme` from the two specs;
  - add "rename, then delete a category" to `categories.spec.ts`.
- If defect 2 needs a new user-facing string, it lands in both `messages/en/*.json` and `messages/uk/*.json`.

## Out of scope
The two ARCH-03 observations that are not confirmed bugs — the UI font has no Cyrillic glyphs (candidate for DEBT-06) and the dashboard "Type" filter affects only "Recent transactions" (candidate for DEBT-05) — and any refactor of the lists beyond what the fix needs.

## Acceptance criteria
- No `test.fixme` remains in `apps/e2e/src/specs/`.
- The bulk-delete spec and the new rename-then-delete spec pass 50 consecutive repeats each (`--repeat-each 50`), reported in the PR next to the pre-fix failure rate.
- The PR states the root cause of each defect and whether 1 and 3 were the same.

## Verification
`pnpm test --force`, `pnpm test:e2e --force` three times in a row, plus the repeat runs above. The suite needs ports `:3000` and `:3001` free, so only one agent runs it at a time.

## Outcome (2026-12-20)

### Defects 1 and 3: one root cause, in React (vendored by Next.js)
- **Same defect.** Both are a React transition that never commits after a server action that calls `revalidatePath`. The app code (`use-bulk-delete.ts`, `use-delete-category.ts`) was not the cause: the stuck transition is the router's own transition, and it stayed stuck when the hook's transition was removed entirely (15 of 80 failed) or when the post-`await` updates were wrapped in `startTransition` (7 of 60 failed, with the dialog then staying open instead).
- **Mechanism, from the React fiber root of a stuck page:** the action response arrives, the router state promise is fulfilled, React starts rendering the new tree, and suspends on the transaction list row of the Flight stream, which is still arriving. The row resolves while that render is still running, so React's `pingSuspendedRoot` cannot restart the render and drops the ping; `markRootSuspended` then marks the transition lane suspended with nothing left to ping it. The root ends with `suspendedLanes = pendingLanes = <transition lane>`, `pingedLanes = 0`, no scheduled callback; the old list stays on screen, and `isPending` stays `true`, which is why every checkbox stayed disabled.
- **Upstream:** facebook/react#35821 ("useDeferredValue gets stuck with a stale value", reproduced with JSX rendered from a server action), fixed by facebook/react#36134 (merged 2026-03-24). Next 16.2.x (up to 16.2.12) vendors React `19.3.0-canary-3f0b9e61-20260317`, which predates the fix; Next 16.3.0 is the first release that vendors a React with it. The project's own `react`/`react-dom` pins do not matter here: the App Router uses Next's vendored React.
- **Why the variants differed:** "select all" + delete and single-row delete replace the list with an element that does not wait on a streamed list row (empty state, or a redirect), so the race needs a partial delete or a category list that still has rows to stream.
- **Fix:** `next` 16.2.7 → 16.5.3 (newest stable, T-11) in the catalog. No app code changed for 1 and 3; there is no app-level fix for a dropped React ping short of avoiding streaming.

### Defect 2: unmapped better-auth 1.7 error code
- better-auth 1.7.31 sign-up throws `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (`api/routes/sign-up.mjs`), not `USER_ALREADY_EXISTS`. `get-auth-error-message-key.ts` now maps both to the existing `userExists` key (no new string), with a unit test.

### Repeat runs (`--project=desktop --repeat-each N`)
| Spec | Before (next 16.2.7) | After (next 16.5.3) |
|---|---|---|
| transactions › bulk-deletes the selected transactions | 4/20, 2/12, 1/16, 3/20, 15/80 with the hook transition removed; ~5 % to 20 % per run | 0/80, then 0/50 |
| categories › renames a category, then deletes it (new) | 0/20, 2/50 | 0/50 |
| categories › deletes a category after confirmation | 3/50 | 0/50 |
| auth › rejects a second sign-up … already registered | 20/20 failed | 0/50 (with the mapping) |

Version bisect on the bulk-delete spec (80 repeats each): 16.2.7 15/80 failed, 16.2.12 12/80, 16.3.0 0/80, 16.5.3 0/80.

## Follow-ups
- **DEP-04** still owns the rest of the frontend upgrade (react/react-dom 19.3, next-intl, zod, RHF, sass, …). `next` is already at 16.5.3 after this card; DEP-04's visual QA in both themes and the live locale-redirect check for the Next minor bump were not done here (the e2e suite, including the visual baselines, ran in the pre-push hook).
- The category delete spec still navigates to `/categories` before deleting (the old workaround). It is harmless now and the new rename-then-delete spec covers the client-side sequence; leave or simplify in a later spec pass.
