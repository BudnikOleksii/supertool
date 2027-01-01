# apps/health-and-food — Next.js tool app

The Health and Food tool: the list of dishes, a food diary with one page per day and one per week, and recipes (PRDs: `docs/product/prds/004-food-diary/prd.md`, `docs/product/prds/006-recipes/prd.md`). It has the shape of [apps/money-tracker](../money-tracker/AGENTS.md): read "Next.js is newer than your training data", "RSC data fetching", "Reads and mutations", "State" and "Routing" there; all of it holds here. This file says only what differs.

## Commands

```bash
pnpm --filter @supertool/health-and-food dev          # next dev on :3002
pnpm --filter @supertool/health-and-food build
pnpm --filter @supertool/health-and-food test         # vitest + jsdom
pnpm --filter @supertool/health-and-food type-check
```

The app needs `API_URL`, and the API has to trust its origin: `AUTH_TRUSTED_ORIGINS` holds `http://localhost:3002`, or a sign-in here is refused.

## What differs from Money Tracker

- **No landing page.** `proxy.ts` gives `createProxy()` an empty `publicPathList`, so a visitor gets the sign-in at `/` too. For a signed-in user `/` redirects to `/diary` (`openDiary`). The diary has a path of its own because Next.js does not apply the title template of a layout to the page of the same segment.
- **No onboarding** (`tool.config.ts`). A page loader calls `requireProfile`, not `requireOnboardedProfile`: the onboarding belongs to Money Tracker, and a user may open this tool first. After a sign-up the diary opens.
- **Settings without a currency.** The page is the shared `SettingsScreen` with `hasCurrency={false}`: the currency belongs to Money Tracker. `src/i18n/settings-messages.test.ts` fails when a text of the page mentions one.
- **Messages.** `src/i18n/constants/` lists only the namespaces that this app shows. A text that Money Tracker shows too is a copy, and `pnpm i18n:parity` fails when the copies differ (T-165).

The user goes to the other tool through the list of tools in the frame; its address is in `EnvConfig` (T-165). Both tools share the session: the cookie of `localhost` does not depend on the port.

e2e: `apps/e2e/src/specs/tools.spec.ts`.
