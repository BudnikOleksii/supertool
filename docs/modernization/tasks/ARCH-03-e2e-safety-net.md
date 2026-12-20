---
id: ARCH-03
title: Playwright e2e + visual baselines for key flows
workstream: WS3
status: done
depends_on: [DEP-01]
touches: [apps/e2e/, package.json, turbo.json, .github/workflows/ci.yml, pnpm-workspace.yaml]
size: M
human_gate: false
---
## Goal
Make "no behaviour change" provable for every later upgrade and migration. The same suite also becomes the SDD bug hunter's base.

## Context
- No Playwright tests exist today, and the root `test:e2e` script is dead.
- Memories: `visual-qa-via-playwright-cli`, `live-ui-capture-gotchas` (auth pinned to `:3000`, seeded operator credentials, a data-rich month), `seed-idempotent-truncate-before-reseed`.
- The BMAD visual-QA captures show the expected screens. AI-03 removed them from the tree; `docs/history/bmad/README.md` explains how to read them from git history.
- pdfaid has `apps/e2e` and skills such as `playwright-atomic-snapshot-spec` and `e2e-testing-patterns`. Use them for ideas only.

## Scope
- **Package.** Create `apps/e2e` with `@playwright/test` at the newest version, via the catalog.
- **Setup.** It runs against the docker-compose stack, or `pnpm dev` + the API + Postgres. The seed must be deterministic (truncate, then seed). Sign-in happens once and is reused through a storage-state file.
- **Flows** (one spec each, data-testid or role selectors):
  - sign-up and sign-in;
  - onboarding;
  - the dashboard (period switch);
  - transactions: add, edit, delete, bulk delete, filter, sort, search, by-category drill-down;
  - categories CRUD;
  - import;
  - export;
  - settings: change password, delete account;
  - locale switch;
  - theme switch;
  - mobile drawer.
- **Visual baselines.** Use `toHaveScreenshot` for key screens in both themes and at mobile and desktop widths, with a tolerance. Store the baselines in the repo and keep them small.
- **CI.** Add an `e2e` job (Postgres service + build) and make root `test:e2e` real. This may be marked non-required at first if it is flaky, but give it a card to become required.

## Acceptance criteria
- `pnpm test:e2e` is green locally, 3 runs in a row with no flakes.
- The CI job is green.
- A short recipe in `apps/e2e/AGENTS.md` (plus a `CLAUDE.md` pair) covers how to run the suite, update baselines, and reset data.

## Outcome
- `apps/e2e` (`@supertool/e2e`, `@playwright/test` 1.66.1 through the catalog): 12 spec files, 79 tests (77 pass, 2 `test.fixme`). `pnpm test:e2e` takes about 50 s locally including the turbo build. The recipe is in `apps/e2e/AGENTS.md`.
- **Stack.** The compose project `supertool-e2e` (`apps/e2e/docker-compose.yml`) runs Postgres (`supertool_e2e`, port 5433, tmpfs) and the pinned Playwright browser server. Playwright itself starts the built API and web app on `:3001` / `:3000` and never reuses a running server.
- **Data isolation.** The database URL is a constant, not an env var. The reset refuses to truncate unless the URL and the server's `current_database()` both end in `_e2e`. No new env vars were added.
- **Baselines.** 24 PNGs, 1.2 MB (6 screens × 2 themes × desktop/mobile, viewport-sized, `maxDiffPixelRatio` 0.01). The browser always runs in `mcr.microsoft.com/playwright:v1.66.1-noble`, locally and in CI, so the baselines carry no platform suffix. Trade-off: Docker is required to run the suite, and the Playwright version is pinned in three places that must move together.
- **Flow → spec.** `auth` (sign-up, sign-in, sign-out, redirect) · `onboarding` · `dashboard` (period switch, type filter) · `transactions` (add, edit, duplicate, delete, bulk delete, filter, sort, search, month navigator, by-category drill-down) · `categories` (CRUD, subcategory, duplicate name) · `import` · `export` · `settings` (profile, change password, delete account) · `locale` · `theme` · `mobile-drawer` · `visual`.

## Follow-ups
- **App bug (not fixed here, spec is `test.fixme`).** Signing up with an email that is already registered shows "Something went wrong. Please try again." instead of "An account with this email already exists". Repro: sign up with any email, sign out, open `/sign-up`, submit the same email. Cause to confirm: `packages/widgets/src/auth/get-auth-error-message-key.ts` maps only `USER_ALREADY_EXISTS`, and better-auth 1.6 appears to answer with a different code. Un-fixme `auth.spec.ts` › "rejects a second sign-up with an email that is already registered" when it is fixed. Candidate for DEBT-01.
- **App bug (not fixed here, spec is `test.fixme`): stale list after bulk-deleting part of the visible rows.** Repro: open a month with several transactions, tick two of them, press Delete in the action bar and confirm. In 8 of 35 local repeats (and with the page fully settled first, 3 of 20) the dialog and the action bar close, but the list keeps all rows and every checkbox stays disabled until a reload. The trace shows the `bulkDeleteTransactions` action answering `success` with the fresh list, so the pending transition in `use-bulk-delete.ts` appears never to commit. "Select all" + delete and the single-row delete passed 15 of 15. Un-fixme `transactions.spec.ts` › "bulk-deletes the selected transactions" when fixed. Candidate for DEBT-05.
- **App bug, probably the same defect (seen once, in the first CI run).** Rename a category, then delete it straight away: the delete action answered `success` with the empty list, and the page kept showing the category. The spec now creates a category, opens `/categories` with a fresh navigation and deletes it (36 of 36 green in local repeats); add a rename → immediate delete spec once the bulk-delete defect is understood.
- **Finding: no Cyrillic glyphs in the UI font.** Ukrainian text (seeded category names, the `uk` locale) is drawn with the platform fallback font, a serif inside the Linux browser container. The baselines record it as is. Candidate for DEBT-06.
- **Finding: the dashboard "Type" filter changes only "Recent transactions".** Summary, top categories and charts ignore it. The spec asserts what the code does today; confirm that this is intended (DEBT-05).
- **The suite needs `:3000` and `:3001`.** The `/api/*` rewrite bakes `API_URL` into the web build, so the suite cannot run on other ports next to a dev server without its own build. Parametrize if parallel UI work becomes a bottleneck.
- **`next start` prints a warning** because the app builds with `output: 'standalone'`. It works; switching the suite to the standalone server would also cover what Docker ships.
- **Required check.** The `e2e` job fails the workflow like every other job, but "required" is a branch-protection setting that does not exist yet. SDD-04 already lists `e2e` among the required checks to configure.
