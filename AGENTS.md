# supertool

Personal tool platform: independent Next.js tool apps (first: Money Tracker) on a shared shell, backed by one NestJS API. pnpm + Turborepo monorepo. Local-only runtime (Docker), no external telemetry. The GitHub repository is **public**: commit nothing company-internal.

This file is the map every session starts with. It says what is where and which file to read for which task; the details live next to the code they describe.

## Workspace map

```
apps/
  money-tracker/   Next.js 16 tool app                                  → apps/money-tracker/AGENTS.md
  api/             NestJS API, better-auth host, owns PostgreSQL        → apps/api/AGENTS.md
  storybook/       component playground for shared/ui, entities, features → apps/storybook/AGENTS.md
  e2e/             Playwright e2e suite + visual baselines              → apps/e2e/AGENTS.md
packages/
  shared/          the shared layer: one package per segment, no package of its own
    core/          @supertool/core: error model, port interfaces, API contract types and pure primitives, also used by the API  → packages/shared/core/AGENTS.md
    config/        @supertool/config: routes, locales, tools registry, limits shared with the API  → packages/shared/config/AGENTS.md
    ui/            @supertool/ui: framework-pure design-system primitives and SCSS tokens → packages/shared/ui/AGENTS.md
    lib/           @supertool/lib: small React/Next libraries (strict context, ports context, locale-aware navigation, action state) → packages/shared/lib/AGENTS.md
  adapters/        one package per vendor behind a port (architecture doc §5)
    auth/          @supertool/adapter-auth: the auth ports, the only frontend user of better-auth → packages/adapters/auth/AGENTS.md
    backend-api/   @supertool/adapter-backend-api: the BackendApi port, the generated API client and its config → packages/adapters/backend-api/AGENTS.md
    env/           @supertool/adapter-env: the EnvConfig port, the only reader of process.env → packages/adapters/env/AGENTS.md
    error-reporter/  @supertool/adapter-error-reporter: the ErrorReporter port, the only user of console → packages/adapters/error-reporter/AGENTS.md
  app-shell/       @supertool/app-shell: composition roots that build the port containers, PortsProvider → packages/app-shell/AGENTS.md
  port-fakes/      @supertool/port-fakes: typed fakes of every port and the `prepareDeferred` helper, for tests and stories → packages/port-fakes/AGENTS.md
  entities/        @supertool/entities: domain types, rules, shared reads and UI atoms used by two or more slices → packages/entities/AGENTS.md
  features/        @supertool/features: user scenarios, one slice each, moved here from the app one by one → packages/features/AGENTS.md
  surfaces/        @supertool/surfaces: the screens → packages/surfaces/AGENTS.md
  shell/           platform shell: tool nav, sidebar, user menu, locale switcher
  lint-config/     oxlint configs + the architecture contour             → packages/lint-config/AGENTS.md
  stylelint-config/  typescript-config/                  config packages
docs/              architecture, modernization cards, SDD spec, AI knowledge, BMAD archive (read-only)
scripts/           ops (pre-push, e2e runner, machine lock, docker clean), afk, i18n parity, AI setup check
docker/            compose file and Dockerfiles of the local runtime
```

Dependency direction: `core` → `config` → `lib` → `ui` → `entities` → `features` → `shell` → `surfaces` → apps; `ui` imports only `lib/src/strict-context` from `lib`. `adapters/*` import only `core`; `app-shell` imports `core`, `config`, `lib`, `entities` and `features` and is the only package that imports adapters; the app gets every port container from it. `port-fakes` imports only `core` and is a `devDependency` of its users. `core`, `config` and `ui` never import Next.js; `lib` does it only in `src/i18n-navigation/` (T-45). The directories under `packages/shared/` are workspace packages of their own. The shell never imports from a tool app. `apps/api` imports `core` and `config` only.

## Commands

Node 26 (`.nvmrc`); pnpm switches itself to the pinned version. Run tools through the pnpm scripts, never through `node_modules/.bin`.

```bash
pnpm install
pnpm dev                # turbo dev: api on :3001, money-tracker on :3000, storybook on :6006
pnpm build              # turbo build
pnpm test               # vitest in every package (the api integration specs need Docker, the stories a Chromium: apps/storybook/AGENTS.md)
pnpm lint               # oxlint over the repo + per-package lint tasks   (pnpm lint:fix)
pnpm lint:arch          # architecture rules against their descending limits
pnpm fmt:check          # oxfmt                                           (pnpm fmt)
pnpm stylelint          # stylelint over SCSS/CSS                         (pnpm stylelint:fix)
pnpm type-check         # tsc (root config) + per-package type-check tasks
pnpm i18n:parity        # en/uk message key parity
pnpm ai:check           # AI setup: size budget, dead paths, pairs, skills
pnpm generate:client    # build the API, then regenerate the contract types and the API client
pnpm test:e2e           # Playwright suite; the pull request runs it, see apps/e2e/AGENTS.md
pnpm compose:up         # full local runtime in Docker (pnpm compose:down)
pnpm docker:clean --dry-run            # list stale Docker resources this repo created
pnpm docker:clean --project <name>     # remove the resources of one compose project
```

- One package: `pnpm --filter @supertool/<name> <script>`.
- Turbo replays cached results. When a gate is the proof of your change, run it with `--force` (`pnpm test --force`; one package: `pnpm turbo run test --filter=@supertool/<name> --force`, never `pnpm --filter <pkg> test --force`, which vitest rejects).

## Hard rules (merge-blocking)

The tag says who watches the rule: `[ci: <job>]` is a job in `.github/workflows/ci.yml`, `[review]` means only the reviewer does.

1. **Money is strings end-to-end.** Postgres `numeric(14,2)`, string amounts in every DTO and in JS. An amount typed as `number`, or float arithmetic on money, is a defect. `[review]`
2. **API access only through the `BackendApi` port** ([docs/ai/knowledge/ports.md](docs/ai/knowledge/ports.md)). The generated client stays inside its adapter, and a hand-written `fetch` to `/api/*` is a defect. `[ci: arch-contour]`; a stale client fails `[ci: client-drift]`
3. **Repositories are the only DB-touching layer** in the API: controllers → services → repositories, no layer skipping. `[review]`
4. **Every user-facing string lands in both locales in the same commit**: `messages/en/<namespace>.json` and `messages/uk/<namespace>.json`. `[ci: i18n-parity]`
5. **Tests ship in the same change as the feature.** `[review]`
6. **Exact dependency versions only** (no `^` or `~`), and **never introduce eslint or prettier**: this repo uses oxlint and oxfmt. `[review]`
7. **Never import from or copy code out of a reference repository.** Configuration patterns may be carried; code may not. `[review]`

## Conventions that apply everywhere

- **Files and directories** are kebab-case. The exception is a component file and its co-located `.module.scss`, `.test.tsx` and `.stories.tsx`, which are PascalCase after the component (`components/app-shell/AppShell.tsx` exports `AppShell`); directories stay kebab-case. Linted by `unicorn/filename-case` and `code-conventions/{directory-case,pascal-case-file}`.
- **Dates.** Transaction dates are `date` columns and `"YYYY-MM-DD"` strings, with no timezone math. Timestamps are `timestamptz` and ISO 8601 UTC.
- **Tests are co-located**: `*.spec.ts` in the API, `*.test.ts(x)` in the frontend packages and apps (`code-conventions/test-file-suffix`).
- **Shared values have one home.** A constant used by more than one app or package lives once in `@supertool/config` (`packages/shared/config/src/`). A constant that an adapter reads lives in `packages/shared/core/src/primitives/` instead, because an adapter imports `core` only.
- **Commits** are conventional commits (commitlint runs in the `commit-msg` hook). Every commit on `main` traces to a modernization card or a GitHub issue.
- **Branches.** Card and issue work happens on `TOOLS-<id>/<brief-kebab-description>` (for example `TOOLS-AI-03/retire-bmad`). Never commit to `main`: it receives PR merges only, after local code review, CI and CodeRabbit.
- **Pushing.** Push with `pnpm push`: it runs the architecture contour for any code change and only then pushes the current branch. A plain `git push` runs the same check in the pre-push hook. The e2e suite runs in the pull request, not before a push (T-138). Never push with `--no-verify`, and never write the push stamp by hand: that is the same as `--no-verify`.
- **Dependency bots.** Dependabot PRs (`dependabot/*` branches, label `dependencies`, `chore(deps): …` commits) need no card or issue. A major that needs code changes becomes a DEP card.
- **Docker.** Remove the containers, volumes and images you created before you report; never touch resources you did not create.

## Pattern authority

- `docs/architecture/target-architecture.md` is the pattern authority for the frontend. Read it before you introduce a dependency or a pattern. It describes the **target**: a package named there exists only once its migration wave has landed.
- `docs/history/bmad/planning-artifacts/architecture.md` is the reference for the system as it is built today, until the migration lands. `docs/history/bmad/` is a read-only archive.
- `docs/modernization/decisions.md` holds the decisions (T-xx) both documents rest on.

**Knowledge delta.** A code PR that changes how the system is built updates the living docs in the same PR: the target-architecture document, the nested `AGENTS.md` of every app or package it touches, and `docs/modernization/decisions.md` when it takes or changes a decision. A PR with nothing to update says `Knowledge delta: none` in its body.

**A rule never describes something that does not exist.** A nested `AGENTS.md` for a new package is written in the PR that creates the package, not before.

## Where to look next

| If you are about to…                                     | Read                                                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Pick up, claim or finish a modernization card            | `docs/modernization/README.md` (board + "Protocol for agents"), then the card in `docs/modernization/tasks/` |
| Change the NestJS API, a DTO, the database or an env var | `apps/api/AGENTS.md`                                                                                         |
| Change a page, a server action, routing or data fetching | `apps/money-tracker/AGENTS.md`                                                                               |
| Add or change a story                                    | `apps/storybook/AGENTS.md`                                                                                   |
| Write or debug an e2e spec, or update visual baselines   | `apps/e2e/AGENTS.md`                                                                                         |
| Add an architecture lint rule, a fixture or a limit      | `packages/lint-config/AGENTS.md`                                                                             |
| Read an environment variable, or add or use a port       | `docs/ai/knowledge/ports.md`                                                                                 |
| Add a feature slice, or move a scenario into one         | the `feature-slice` or `slice-migration` skill; `docs/ai/knowledge/slice-migration.md`                       |
| Write TypeScript or React anywhere                       | `.claude/rules/javascript.md`, `.claude/rules/typescript.md`, `.claude/rules/react.md`                       |
| Add or change a user-facing string                       | `.claude/rules/i18n.md`                                                                                      |
| Write SCSS                                               | `.claude/rules/styles.md`                                                                                    |
| Decide where new frontend code goes                      | `docs/architecture/target-architecture.md` §16 "Daily rules"                                                 |
| Write or run unit and integration tests                  | `docs/ai/knowledge/testing.md`                                                                               |
| Change anything a user can see                           | `docs/ai/knowledge/visual-qa.md`                                                                             |
| Add, update or remove a skill                            | `docs/ai/knowledge/skills.md`                                                                                |
| Work as an afk role, or change the afk scripts           | `docs/sdd/spec.md`                                                                                           |
| Comment on a story or PR as the orchestrator session     | `docs/sdd/spec.md` §6: every comment carries a marker                                                        |

The files in `.claude/rules/` are scoped by path: Claude Code loads each one when it touches a matching file. Other agents read the ones listed above for the task at hand.

## Changing these instructions

- Before you add a line here, try the stronger places first: a lint rule, then a hook, a permission or a CI step, then a skill for an occasional procedure, then the nested `AGENTS.md` of the one app it concerns. A line lands in this file only when almost every task needs it.
- Every nested `AGENTS.md` has a sibling `CLAUDE.md` whose only content is `@AGENTS.md`.
- This file stays under 200 lines.
