# Visual QA

Long-form companion of the root `AGENTS.md`. Loaded on demand.

Green lint, type-check, tests and build say nothing about how a screen looks. A change that renders or restyles UI is not done until someone has looked at it. This file collects what the repository already requires; it adds no new rule.

## When it is required

Any change that touches `packages/ui`, the UI of `packages/shell` or `packages/widgets`, an app screen in `apps/money-tracker`, or styles. The PR template (`.github/pull_request_template.md`) has a "Visual QA" section for it; fill it in or tick "Not a UI/style change".

## What to capture

- Every changed or added component or screen in **both themes**, light and dark. The theme is the `data-theme` attribute (`packages/ui/src/styles/tokens/theme.scss`).
- **Both viewports**, mobile and desktop. The e2e baselines use 1440×900 and Pixel 7; use the same sizes so captures are comparable.
- **Open and interactive states**, not only the resting state: an expanded select, an open dialog, dropdown or drawer, a visible toast.

## Three ways to look, from cheapest to fullest

1. **Storybook** for a `packages/ui` primitive or a widget: `pnpm --filter @supertool/storybook dev` (port 6006) and switch the theme in the toolbar. See `apps/storybook/AGENTS.md`.
2. **The running app** for a screen:
   - Start the stack with `pnpm dev` (API on 3001, app on 3000; Postgres from `docker compose -f docker/docker-compose.yml up postgres`, as the root `README.md` describes).
   - The app must be on port **3000**: the API trusts only the origins in `AUTH_TRUSTED_ORIGINS`, and sign-in from another port is refused.
   - Ports 3000 and 3001 are shared by every worktree on the machine, so only one UI-QA task can run at a time. `node scripts/ops/machine-lock.mjs status devserver` shows whether an e2e run holds them; `node scripts/ops/machine-lock.mjs run devserver -- <command>` runs your command under the same lock.
   - Capture with `playwright-cli` (allowed in `.claude/settings.json`). Its scratch directory `.playwright-cli/` is git-ignored: captures are evidence for the PR, never committed.
3. **The e2e visual baselines** for the six covered screens: `apps/e2e/src/specs/visual.spec.ts` compares them in both themes and both viewports against `apps/e2e/baselines/`. The pre-push hook runs it. After an intended UI change, update the baselines as `apps/e2e/AGENTS.md` describes and look at every changed PNG before committing. An unexpected diff is a regression until proven otherwise.

## Reporting

Attach or link the screenshots in the PR and name each known divergence. If you could not look at the UI, say so in the PR instead of implying that the gates cover it.

## After you finish

Stop the dev servers and remove the Docker containers and volumes you started (`docs/modernization/README.md`, "Protocol for agents", step 6).
