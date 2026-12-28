---
id: DEBT-01
title: Carried-over debt — auth and fetch-edge resilience (frontend)
workstream: backlog
status: done
depends_on: []
touches: [apps/money-tracker/src/actions/, apps/money-tracker/src/app/, packages/widgets/, packages/shell/]
size: M
human_gate: false
---
## Goal
Harden the places where a failed fetch or auth call is swallowed, mis-reported or left unhandled in the frontend.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- Almost every item sits in code that a migration wave rewrites or moves, so the card holds no work of its own and is `done`: 12 of 13 items are moved and item 1 is closed. Item 2 is done since ARCH-05 (05d).
- Item 1, live check on 2026-12-21 (`main` at `5a78af2`): `next dev` of the app with `API_URL` pointing at a closed port; `GET /en` and `GET /uk` both answered 200 and rendered the landing, with no error in the dev-server log. This matches the code: the generated client catches the rejected fetch and `fetchProfile` returns `null`. Not checked live: the authenticated path, and a slow or hanging API (timeout).
- Item 8 is a product decision: the sign-up locale is captured (T-68).
- Same root cause: items 4 and 5 (read actions that swallow errors; the same template is in `fetch-profile.ts`, `fetch-profile-locale.ts` and `fetch-latest-transaction-date.ts`); items 2, 3, 9 and 10 (the three auth-form submit handlers); item 13 and DEBT-04 #3 (name length and trimming); item 6 is one pattern on every mutation surface (the `UNAUTHORIZED` copy exists in seven namespaces, none with a link).
- Item 13: `category-form-schema.ts` has the same missing bound.

## Items
| # | Item | Origin | Where | Verdict |
|---|---|---|---|---|
| 1 | Public landing returns 500 when the API is network-down: `fetchProfile()` rejects, the RSC throws. Treat a fetch failure as unauthenticated and render the landing. | 7-4 | `apps/money-tracker/src/app/[locale]/page.tsx`, `src/actions/fetch-profile.ts` | closed: not reproducible — the landing renders with the API unreachable (live check 2026-12-21); the item was inaccurate. The missing test is done in ARCH-05 (05c): `app/[locale]/unreachable-api.test.tsx` renders the layout and the landing over the real adapter and a closed port |
| 2 | No `try/catch` around `authClient` calls in `SignInForm`, `SignUpForm`, `ChangePasswordForm`: a network rejection is not mapped to the localized `generic` error. Fix all auth forms together. | 7-2, retro 7 action 1 | `packages/widgets/src/components/*-form/` | done in ARCH-05 (05d): the `AuthGateway` reports the rejection and returns the code `UNKNOWN`, and the three forms show `generic` and enable the button again; tests in `create-auth-gateway.test.ts` and next to the forms |
| 3 | Double-submit window in the auth forms: the button disables only after async zod validation; a sign-up double-click can surface a false `userExists`. | 1-5 | `packages/widgets/src/components/sign-up-form/`, `sign-in-form/` | done in ARCH-08 (PR E): the button is disabled from the submit on, before the validation, and stays disabled after an account was created; tests next to the three forms in `packages/features/src/auth/ui/` |
| 4 | `fetch-category-list` drops `error` and returns `[]`, so an API failure renders the "No categories yet" empty state. | 2-6 | `apps/money-tracker/src/actions/fetch-category-list.ts` | done in ARCH-05 (05c): the reader returns `success` or `error`, and the category screens show an alert; test in `app/[locale]/failed-reads.test.tsx`. The reader is `packages/entities/src/category/api/fetch-category-list.ts` since ARCH-06 (06c) |
| 5 | `fetch-transaction` returns `null` for every error, so a 401/500 looks like "not found" and redirects to the list. Same template in other `fetch-*` read actions. | 2-4 | `apps/money-tracker/src/actions/fetch-transaction.ts` | done in ARCH-05 (05c): 404 is "not found", 401 redirects to sign-in, anything else is a failed read (`resolveReadFailure`); tests in `actions/fetch-actions.test.ts` and `failed-reads.test.tsx` |
| 6 | `UNAUTHORIZED` is a dead end on mutation surfaces: the import error panel (and `TransactionForm` errors) show "session expired" with no sign-in link or redirect. Needs one cross-cutting pattern. | 5-2 | `apps/money-tracker/src/components/transaction-import/import-error-panel/` | done in ARCH-05 (05c): `ActionErrorMessage` in `packages/widgets/src/action-error/` shows a message with a link to sign-in on every mutation surface (T-113); e2e in `expired-session.spec.ts` |
| 7 | Shell locale switch returns early when `userName` is undefined, and a failed persist silently blocks the visible locale switch (unhandled rejection). | 1-6 | `apps/money-tracker/src/app/[locale]/AppShellSection.tsx`, `packages/shell/src/components/locale-switcher/` | done in ARCH-09 (09a): the page opens in the chosen language also when the save is rejected, and a signed-in user without `userName` (in the onboarding) saves the choice; a visitor sends no request. Tests in `packages/widgets/src/app-frame/ui/AppShell.test.tsx`, `AppShellSection.test.tsx` and the e2e `locale.spec.ts` |
| 8 | New users always get `locale = 'en'` whatever locale they signed up under (DB default). Product decision: capture the sign-up locale or not. | 1-6 | `apps/api/src/auth/auth.ts`, `apps/api/src/database/schemas/users.ts` | done in ARCH-08 (PR E, its second PR; T-68): the sign-up form sends the language of the page, and the API saves it when it is a supported one; anything else keeps the default. Tests: `apps/api/test/integration/sign-up-locale.integration.spec.ts`, e2e `locale.spec.ts`; requirement in `docs/specs/auth/spec.md` |
| 9 | `ChangePasswordForm`: a stale success alert and a stale form-level error survive a re-submit that fails client validation. Clear both at the top of `submit`. | 7-2 (retro 7) | `packages/widgets/src/components/change-password-form/` | done in ARCH-08 (PR E): every submit first clears both messages; tests in `ChangePasswordForm.test.tsx`, requirement in `docs/specs/settings/spec.md` |
| 10 | `ChangePasswordForm` test gaps: no second-submit stale-state regression test; no explicit "passwords are never echoed or logged" assertion. | 7-2 (retro 7) | same | done in ARCH-08 (PR E): tests of the second submit, and of all three auth forms for a password in the page, the console or the address |
| 11 | The authenticated landing-page test mocks `redirect` as non-throwing. Make it throw and assert `LandingPage` is not rendered. | 7-4 (retro 7) | `apps/money-tracker/src/app/[locale]/page.test.tsx` | done in ARCH-09 (#235): `redirect` throws in the test as in Next.js, and the page rejects with that error, so it renders nothing |
| 12 | A legacy user row with NULL/empty `first_name` cannot save a locale-only or currency-only settings change until a first name is typed. | 7-1 (retro 7) | settings form + `apps/api/src/modules/users/` | done in ARCH-08 (PR D): while both names stay as they are stored, a user without a first name can save the other settings, and the request contains no name; tests in `packages/features/src/profile/`, requirement in `docs/specs/settings/spec.md` |
| 13 | The frontend zod schema omits the `NAME_MAX_LENGTH` bound for first/last name (the server enforces it). | 7-1 (retro 7) | settings and sign-up form schemas | done in ARCH-08 (PR D) for the settings and the category schema: a longer name gets its own message; tests in `packages/features/src/{profile,categories-manage}/model/`. The auth form schema is done in ARCH-08 (PR E), with a message for each name; tests in `packages/features/src/auth/ui/SignUpForm.test.tsx` |
| 14 | better-auth accepts `locale` on `/update-user` too since DEBT-01 #8, with the same check as at a sign-up. A test covers the ignored value only; none shows that a supported value is saved there. The app changes the language through `PATCH /users/me`. | review of #203 | `apps/api/test/integration/sign-up-locale.integration.spec.ts` | open: one more assertion with the next change of `auth.ts` |

## Acceptance criteria
- Every item is either fixed with a test, or closed with a one-line reason in this card.
- User-facing strings land in both locales in the same change.
