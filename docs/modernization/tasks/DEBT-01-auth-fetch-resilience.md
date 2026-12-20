---
id: DEBT-01
title: Carried-over debt — auth and fetch-edge resilience (frontend)
workstream: backlog
status: todo
depends_on: []
touches: [apps/money-tracker/src/actions/, apps/money-tracker/src/app/, packages/widgets/, packages/shell/]
size: M
human_gate: true
---
## Goal
Harden the places where a failed fetch or auth call is swallowed, mis-reported or left unhandled in the frontend.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

## Items
| # | Item | Origin | Where |
|---|---|---|---|
| 1 | Public landing returns 500 when the API is network-down: `fetchProfile()` rejects, the RSC throws. Treat a fetch failure as unauthenticated and render the landing. | 7-4 | `apps/money-tracker/src/app/[locale]/page.tsx`, `src/actions/fetch-profile.ts` |
| 2 | No `try/catch` around `authClient` calls in `SignInForm`, `SignUpForm`, `ChangePasswordForm`: a network rejection is not mapped to the localized `generic` error. Fix all auth forms together. | 7-2, retro 7 action 1 | `packages/widgets/src/components/*-form/` |
| 3 | Double-submit window in the auth forms: the button disables only after async zod validation; a sign-up double-click can surface a false `userExists`. | 1-5 | `packages/widgets/src/components/sign-up-form/`, `sign-in-form/` |
| 4 | `fetch-category-list` drops `error` and returns `[]`, so an API failure renders the "No categories yet" empty state. | 2-6 | `apps/money-tracker/src/actions/fetch-category-list.ts` |
| 5 | `fetch-transaction` returns `null` for every error, so a 401/500 looks like "not found" and redirects to the list. Same template in other `fetch-*` read actions. | 2-4 | `apps/money-tracker/src/actions/fetch-transaction.ts` |
| 6 | `UNAUTHORIZED` is a dead end on mutation surfaces: the import error panel (and `TransactionForm` errors) show "session expired" with no sign-in link or redirect. Needs one cross-cutting pattern. | 5-2 | `apps/money-tracker/src/app/[locale]/transactions/import/components/import-error-panel/` |
| 7 | Shell locale switch returns early when `userName` is undefined, and a failed persist silently blocks the visible locale switch (unhandled rejection). | 1-6 | `apps/money-tracker/src/app/[locale]/AppShellSection.tsx`, `packages/shell/src/components/locale-switcher/` |
| 8 | New users always get `locale = 'en'` whatever locale they signed up under (DB default). Product decision: capture the sign-up locale or not. | 1-6 | `apps/api/src/auth/auth.ts`, `apps/api/src/database/schemas/users.ts` |
| 9 | `ChangePasswordForm`: a stale success alert and a stale form-level error survive a re-submit that fails client validation. Clear both at the top of `submit`. | 7-2 (retro 7) | `packages/widgets/src/components/change-password-form/` |
| 10 | `ChangePasswordForm` test gaps: no second-submit stale-state regression test; no explicit "passwords are never echoed or logged" assertion. | 7-2 (retro 7) | same |
| 11 | The authenticated landing-page test mocks `redirect` as non-throwing. Make it throw and assert `LandingPage` is not rendered. | 7-4 (retro 7) | `apps/money-tracker/src/app/[locale]/page.test.tsx` (verify name) |
| 12 | A legacy user row with NULL/empty `first_name` cannot save a locale-only or currency-only settings change until a first name is typed. | 7-1 (retro 7) | settings form + `apps/api/src/modules/users/` |
| 13 | The frontend zod schema omits the `NAME_MAX_LENGTH` bound for first/last name (the server enforces it). | 7-1 (retro 7) | settings and sign-up form schemas |

## Acceptance criteria
- Every item is either fixed with a test, or closed with a one-line reason in this card.
- User-facing strings land in both locales in the same change.
