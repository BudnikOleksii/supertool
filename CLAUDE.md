# supertool

Personal tool platform: independent Next.js tool apps (first: Money Tracker) on a shared shell, backed by one NestJS API. pnpm + Turborepo monorepo. Local-only runtime (Docker), public GitHub repo (commit nothing company-internal), no external telemetry.

**Pattern authority:** `docs/architecture/target-architecture.md` — consult it before introducing any new dependency or pattern; `docs/history/bmad/planning-artifacts/architecture.md` remains the reference for the as-built system until the migration lands. Work is planned in `docs/modernization/`; every commit on `main` traces to a modernization card or a GitHub issue. `docs/history/bmad/` is a read-only archive of the retired BMAD artifacts.

## Workspace layout

```
apps/
  money-tracker/   # Next.js 16 tool app (Story 1.4+)
  api/             # NestJS API, better-auth host, owns PostgreSQL (Story 1.2+)
  storybook/       # component playground (Story 1.4+)
  e2e/             # Playwright e2e suite + visual baselines (see apps/e2e/AGENTS.md)
packages/
  shell/           # platform shell: tool nav, user menu, locale switcher
  widgets/         # cross-app composed widgets (auth forms first)
  ui/              # framework-pure design-system primitives (SCSS)
  shared/          # constants, types, tools registry, generated API client
  next-shared/     # Next-specific shared code (i18n routing, client factory)
  lint-config/  stylelint-config/  typescript-config/   # config packages
```

Dependency direction: `shared` → `ui` → `widgets`/`shell` → apps. `next-shared` may depend on Next.js; nothing below it may. Shell never imports from tool apps.

## Commands

```bash
pnpm install            # Node 26 LTS, pnpm self-switches to the pinned version
pnpm dev                # turbo dev (apps arrive in later stories)
pnpm build              # turbo build
pnpm test               # vitest via turbo
pnpm test:e2e           # Playwright suite (needs Docker; ports 3000/3001 free)
pnpm lint / lint:fix    # oxlint (whole repo) + per-package lint tasks
pnpm lint:arch          # architecture rules against their limits (see packages/lint-config/AGENTS.md)
pnpm fmt / fmt:check    # oxfmt
pnpm stylelint          # stylelint (whole repo SCSS/CSS) + per-package tasks
pnpm type-check         # tsc (root config) + per-package type-check tasks
pnpm docker:clean       # remove stale Docker resources this repo created (--dry-run lists, --project <name> limits)
```

## Hard rules (merge-blocking — from architecture.md Enforcement Guidelines)

1. **Money is strings end-to-end.** Postgres `numeric(14,2)`, string amounts in every DTO and in JS. An amount typed as `number` or float arithmetic on money is a defect (D1).
2. **API access only via the generated client** (`packages/shared/src/generated/`). A hand-written `fetch` to `/api/*` is a defect (NFR6).
3. **Repositories are the only DB-touching layer.** Controllers → services → repositories; no layer skipping (D7).
4. **Every user-facing string lands in both locales in the same commit** — `messages/en/<namespace>.json` and `messages/uk/<namespace>.json`; the CI key-parity gate (`pnpm i18n:parity`) fails otherwise (FR19/FR20).
5. **Tests ship in the same story as the feature** (NFR1).
6. **Exact dependency versions only** (no `^`/`~`); **never introduce eslint or prettier** — this repo uses oxlint + oxfmt (NFR2).
7. **Never import from or copy code out of a reference repository** (the former `track-my-life` example checkout, which is no longer on disk) — reference-only (ED1). Configuration patterns may be carried; code may not.

## Conventions

Each convention has one home. Path-scoped details live in `.claude/rules/`: `javascript.md` (no comments, exports, naming), `typescript.md`, `react.md`, `next-app.md` (RSC reads, server actions, routing), `nestjs-apis.md` (explicit `@Inject`, DTOs, env), `i18n.md`, `styles.md`, `storybook.md`.

- Files/dirs: kebab-case, except component files and their co-located `.module.scss`/`.test.tsx`/`.stories.tsx`, which are PascalCase after the component (`components/app-shell/AppShell.tsx` exporting `AppShell`); dirs stay kebab-case.
- DB: snake_case tables/columns, Drizzle camelCase mapping; UUIDv7 app-side PKs; one schema file per table in `apps/api/src/database/schemas/`.
- API: `/api/v1/...`, camelCase JSON, errors `{ statusCode, code, message, details? }`, offset pagination `{ data, meta }`, DELETE → 204.
- Dates: transaction dates are `date` columns / `"YYYY-MM-DD"` strings — no timezone math; timestamps are `timestamptz` / ISO 8601 UTC.
- Tests co-located (`*.spec.ts` API, `*.test.ts(x)` frontend); Testcontainers integration tests in `apps/api/test/integration/`.
- Commits: conventional commits, enforced by commitlint.
- Pushing: the pre-push hook runs the architecture contour for any code change, then the e2e suite when the pushed commits can affect the app (one run at a time per machine); never push with `--no-verify`.
- Branches: card/issue work happens on `TOOLS-<id>/<brief-kebab-description>` (e.g. `TOOLS-AI-03/retire-bmad`) — never commit directly to `main`. `main` receives PR merges only, after local code review + CI + CodeRabbit (NFR2). Open PRs via the `create-pr` skill.
- Dependency bots: Dependabot PRs (`dependabot/*` branches, label `dependencies`, `chore(deps): …` commits) need no card or issue (T-59); a major that needs code changes becomes a DEP card.
