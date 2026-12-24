# Visual QA

Long-form companion of the root `AGENTS.md`. Loaded on demand.

Green lint, type-check, tests and build say nothing about how a screen looks. A change that renders or restyles UI is not done until someone has looked at it. This file collects what the repository already requires; it adds no new rule.

## When it is required

Any change that touches `packages/shared/ui`, the UI of `packages/entities` or `packages/features`, or `packages/shell`, an app screen in `apps/money-tracker`, or styles. The PR template (`.github/pull_request_template.md`) has a "Visual QA" section for it; fill it in or tick "Not a UI/style change".

## What to capture

- Every changed or added component or screen in **both themes**, light and dark. The theme is the `data-theme` attribute (`packages/shared/ui/src/styles/tokens/theme.scss`).
- **Both viewports**, mobile and desktop. The e2e baselines use 1440×900 and Pixel 7; use the same sizes so captures are comparable.
- **Open and interactive states**, not only the resting state: an expanded select, an open dialog, dropdown or drawer, a visible toast.

## Three ways to look, from cheapest to fullest

1. **Storybook** for a `packages/shared/ui` primitive or a component with a story: `pnpm --filter @supertool/storybook dev` (port 6006) and switch the theme in the toolbar. See `apps/storybook/AGENTS.md`.
2. **The running app** for a screen:
   - Start the stack with `pnpm dev` (API on 3001, app on 3000; Postgres from `docker compose -f docker/docker-compose.yml up postgres`, as the root `README.md` describes).
   - The app must be on port **3000**: the API trusts only the origins in `AUTH_TRUSTED_ORIGINS`, and sign-in from another port is refused.
   - Ports 3000 and 3001 are shared by every worktree on the machine, so only one UI-QA task can run at a time. `node scripts/ops/machine-lock.mjs status devserver` shows whether an e2e run holds them; `node scripts/ops/machine-lock.mjs run devserver -- <command>` runs your command under the same lock.
   - To compare with `main`, build it in a second worktree (`git worktree add --detach .claude/worktrees/<name> origin/main`), never in a `git clone`: a clone has its own `.git`, so it does not see the lock, but it uses the same ports and the same e2e containers, and two runs then remove each other's database.
   - Before you trust a capture, check which checkout serves port 3000: `lsof -a -p $(lsof -nP -iTCP:3000 -sTCP:LISTEN -t) -d cwd -Fn`. A dev server left running in another `.claude/worktrees/*` checkout serves that checkout's code. Never kill a process you did not start; wait for it or ask.
   - Sign in as the seeded operator (credentials in `apps/api/.env.example`). Pages open on the current month, which is empty; use `?period=2024-12`, the busiest seeded month.
   - Force a theme for a capture with `localStorage.setItem('theme', 'dark' | 'light')` and a reload, then check `document.documentElement.getAttribute('data-theme')`.
   - Before a screenshot or an axe run, disable transitions and animations (`*,*::before,*::after{transition:none!important;animation:none!important}`) and wait until CSS modules have applied (poll a known computed style): a capture taken right after load shows mid-transition colours, and axe on an unstyled page reports false passes.
   - Capture with `pnpm playwright-cli <command>` (allowed in `.claude/settings.json`), from the root of your checkout. It is the CLI of the Playwright version that `apps/e2e` pins, and `apps/e2e/.playwright/cli.config.json` makes it use the headless Chromium that `pnpm test` needs too (`apps/storybook/AGENTS.md` has the command that installs it once). `pnpm playwright-cli --help` lists the commands and names the file of its skill. The usual ones:
     - `pnpm playwright-cli -s=<name> open <url>` opens a browser. Named sessions are independent, so parallel captures do not collide, and each checkout has its own.
     - `… resize 1440 900` sets the desktop size; `open --device="Pixel 7" <url>` opens a mobile browser.
     - `… snapshot` prints the page with the references that `fill` and `click` take; `… eval "<expression>"` runs a line of JavaScript in the page.
     - `… screenshot --filename=.playwright-cli/<file>.png`, with `--full-page` for the whole page. Look at the file with the Read tool.
     - `… close` closes the browser of the session.

     Paths are relative to `apps/e2e`, so the captures are in its directory `.playwright-cli/`. It is git-ignored: captures are evidence for the PR, never committed.
3. **The e2e visual baselines** for the six covered screens: `apps/e2e/src/specs/visual.spec.ts` compares them in both themes and both viewports against `apps/e2e/baselines/`. The pre-push hook runs it. After an intended UI change, update the baselines as `apps/e2e/AGENTS.md` describes and look at every changed PNG before committing. An unexpected diff is a regression until proven otherwise.

## Reporting

Attach or link the screenshots in the PR and name each known divergence. If you could not look at the UI, say so in the PR instead of implying that the gates cover it.

## After you finish

Stop the dev servers and remove the Docker containers and volumes you started (`docs/modernization/README.md`, "Protocol for agents", step 6).
