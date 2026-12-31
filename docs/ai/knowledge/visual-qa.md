# Visual QA

Long-form companion of the root `AGENTS.md`. Loaded on demand.

Green lint, type-check, tests and build say nothing about how a screen looks. A change that renders or restyles UI is not done until someone has looked at it. This file collects what the repository already requires; it adds no new rule.

## When it is required

Any change that touches `packages/shared/ui`, the UI of `packages/entities`, `packages/features`, `packages/widgets` or `packages/surfaces`, an app screen in `apps/money-tracker` or `apps/health-and-food`, or styles. The PR template (`.github/pull_request_template.md`) has a "Visual QA" section for it; fill it in or tick "Not a UI/style change".

## What to capture

- Every changed or added component or screen in **both themes**, light and dark. The theme is the `data-theme` attribute (`packages/shared/ui/src/styles/tokens/theme.scss`).
- **Both viewports**, mobile and desktop. The e2e baselines use 1440×900 and Pixel 7; use the same sizes so captures are comparable.
- **Open and interactive states**, not only the resting state: an expanded select, an open dialog, dropdown or drawer, a visible toast.

## Three ways to look, from cheapest to fullest

1. **Storybook** for a `packages/shared/ui` primitive or a component with a story: `pnpm --filter @supertool/storybook dev` (port 6006) and switch the theme in the toolbar. See `apps/storybook/AGENTS.md`.
2. **The running app** for a screen:
   - Start the stack with `pnpm dev` (API on 3001, app on 3000; Postgres from `docker compose -f docker/docker-compose.yml up postgres`, as the root `README.md` describes). A worktree without `.env` files, as in an afk tick, has its own commands: "The app in a worktree without `.env`" below.
   - The app must be on port **3000** (or in port slot 2, which sets the origins too): the API trusts only the origins in `AUTH_TRUSTED_ORIGINS`, and sign-in from another port is refused.
   - Ports 3000 and 3001 are shared by every worktree on the machine, so only one UI-QA task can run at a time on them. A second one takes port slot 2 ("The second port slot" below). `node scripts/ops/machine-lock.mjs status devserver` shows whether an e2e run holds them; `node scripts/ops/machine-lock.mjs run devserver -- <command>` runs your command under the same lock.
   - To compare with `main`, build it in a second worktree (`git worktree add --detach .claude/worktrees/<name> origin/main`), never in a `git clone`: a clone has its own `.git`, so it does not see the lock, but it uses the same ports and the same e2e containers, and two runs then remove each other's database.
   - Before you trust a capture, check which checkout serves port 3000: `lsof -a -p $(lsof -nP -iTCP:3000 -sTCP:LISTEN -t) -d cwd -Fn`. A dev server left running in another `.claude/worktrees/*` checkout serves that checkout's code. Never kill a process you did not start; wait for it or ask.
   - Sign in on `/sign-in` as the seeded operator, `operator@supertool.local` with the password `operator-local-password` (public local values, the ones of `apps/api/.env.example`). The API limits the sign-ins per minute (`429`, "Too many attempts"): sign in once per browser session and keep it for all captures. Pages open on the current month, which is empty; use `?period=2024-12`, the busiest seeded month: `/transactions?period=2024-12`. The routes are the directories of `apps/money-tracker/src/app/[locale]/`; Ukrainian has the prefix `/uk`, English has none. The app remembers the language in the cookie `NEXT_LOCALE`: after a visit to `/uk` a path without a prefix opens in Ukrainian, so set the cookie to `en` before you capture English again.
   - Force a theme for a capture with `localStorage.setItem('theme', 'dark' | 'light')` and a reload, then check `document.documentElement.getAttribute('data-theme')`.
   - Before a screenshot or an axe run, disable transitions and animations (`*,*::before,*::after{transition:none!important;animation:none!important}`) and wait until CSS modules have applied (poll a known computed style: the parent of `main` gets `display: flex` from the shell's module): a capture taken right after load shows mid-transition colours, and axe on an unstyled page reports false passes. A navigation or a reload drops the style, so add it again after each one.
   - Capture with `pnpm playwright-cli <command>` (allowed in `.claude/settings.json`), from the root of your checkout. It is the CLI of the Playwright version that `apps/e2e` pins, and `apps/e2e/.playwright/cli.config.json` makes it use the headless Chromium that `pnpm test` needs too (`apps/storybook/AGENTS.md` has the command that installs it once). `pnpm playwright-cli --help` lists the commands and names the file of its skill. The usual ones:
     - `pnpm playwright-cli -s=<name> open <url>` opens a browser. Named sessions are independent, so parallel captures do not collide, and each checkout has its own.
     - `… resize 1440 900` sets the desktop size; `open --device="Pixel 7" <url>` opens a mobile browser.
     - `… goto <url>` opens another page in the session.
     - `… fill "getByLabel('Email')" <text>` and `… click "getByRole('button', { name: 'Sign in' })"` take a Playwright locator, or a reference that `… snapshot` prints.
     - `… eval "<expression>"` runs JavaScript in the page; `"async () => { … }"` for more than one statement. This one does the preparation above, after each navigation:

       ```bash
       pnpm playwright-cli -s=<name> eval "async () => { const style = document.createElement('style'); style.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; document.head.append(style); await document.fonts.ready; for (let attempt = 0; getComputedStyle(document.querySelector('main').parentElement).display !== 'flex'; attempt += 1) { if (attempt === 50) { throw new Error('the CSS modules have not applied'); } await new Promise((resolve) => setTimeout(resolve, 100)); } return document.documentElement.getAttribute('data-theme'); }"
       ```

     - `… screenshot --filename=.playwright-cli/<file>.png`, with `--full-page` for the whole page. Look at the file with the Read tool.
     - `… close` closes the browser of the session.

     Paths are relative to `apps/e2e`, so the captures are in its directory `.playwright-cli/`. It is git-ignored: captures are evidence for the PR, never committed.
3. **The e2e visual baselines** for the six covered screens: `apps/e2e/src/specs/visual.spec.ts` compares them in both themes and both viewports against `apps/e2e/baselines/`. The job `e2e` of the pull request runs it, a push does not, so run it yourself before you push a change of these screens. After an intended UI change, update the baselines as `apps/e2e/AGENTS.md` describes and look at every changed PNG before committing. An unexpected diff is a regression until proven otherwise.

## The app in a worktree without `.env`

The built app on the database of the e2e suite, which is empty at the start and has no volume. Run everything from the root of your checkout, with your own `<name>` for the compose project. Ports 3000, 3001 and 5433 must be free; hold the lock `devserver` unless the afk runner holds it for you.

```bash
pnpm install --frozen-lockfile
pnpm gates build '--filter=@supertool/e2e^...'
docker compose -p <name> -f apps/e2e/docker-compose.yml up --detach --wait postgres

# two servers, each one in the background
DATABASE_URL=postgres://supertool:supertool@127.0.0.1:5433/supertool_e2e pnpm --filter @supertool/api exec node --env-file=.env.example dist/main.js
API_URL=http://localhost:3001 pnpm --filter @supertool/money-tracker exec next start --port 3000

# both answer when the app is ready
curl -s --retry 30 --retry-delay 1 --retry-connrefused http://localhost:3001/api/v1/health
curl -s --retry 30 --retry-delay 1 --retry-connrefused -o /dev/null -w '%{http_code}\n' http://localhost:3000/sign-in
```

The API creates the tables and the seeded data itself when it starts. After a change of the code, build again and start the servers again.

### The second port slot

While another checkout holds the lock `devserver`, run yours in port slot 2: web 3100, API 3101, PostgreSQL 5533, lock `devserver-2` (T-145). The afk loop always uses slot 1. The commands of the block above become these; the build needs `API_URL` too, because the web app keeps the address of the API from its build, and without it your app talks to the API of the other checkout.

```bash
API_URL=http://localhost:3101 pnpm gates build '--filter=@supertool/e2e^...'
E2E_POSTGRES_PORT=5533 docker compose -p <name> -f apps/e2e/docker-compose.yml up --detach --wait postgres
PORT=3101 BETTER_AUTH_URL=http://localhost:3101 AUTH_TRUSTED_ORIGINS=http://localhost:3100 DATABASE_URL=postgres://supertool:supertool@127.0.0.1:5533/supertool_e2e pnpm --filter @supertool/api exec node --env-file=.env.example dist/main.js
API_URL=http://localhost:3101 pnpm --filter @supertool/money-tracker exec next start --port 3100

curl -s --retry 30 --retry-delay 1 --retry-connrefused http://localhost:3101/api/v1/health
curl -s --retry 30 --retry-delay 1 --retry-connrefused -o /dev/null -w '%{http_code}\n' http://localhost:3100/sign-in
```

Hold the lock while the servers run: `node scripts/ops/machine-lock.mjs run devserver-2 -- <command>`.

### To finish

Stop the two servers: stop the background tasks that you started them as (`TaskStop` in Claude Code). An afk tick is denied `kill`. Then:

```bash
docker compose -p <name> -f apps/e2e/docker-compose.yml down --volumes
pnpm docker:clean --project <name>
```

## Reporting

Attach or link the screenshots in the PR and name each known divergence. If you could not look at the UI, say so in the PR instead of implying that the gates cover it.

## After you finish

Stop the dev servers and remove the Docker containers and volumes you started (`docs/modernization/README.md`, "Protocol for agents", step 6).
