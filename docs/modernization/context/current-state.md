# Current state (audit 2026-12-20)

This is a read-only audit of `main` at `7d81717`. Use it as the baseline for every task. Re-verify any number before you rely on it in code.

## Product and process

- Money Tracker (Next.js 16 app) + NestJS API + Postgres in Docker, local only. The BMAD backlog is complete: epics 1–7 and their retros are done (`docs/history/bmad/implementation-artifacts/sprint-status.yaml`; moved there from the BMAD output folder by AI-03).
- The delivery pipeline was BMAD + the `story-cycle` skill (state machine with a NEXT directive for `/loop`). The pipeline is idle.

## Size

| Package | Tracked files | ts/tsx | Test files |
|---|---|---|---|
| apps/money-tracker | 349 | 256 | 78 |
| apps/api | 197 | 172 | 51 (+14 integration, Testcontainers) |
| packages/ui | 102 | 62 | 27 |
| packages/shared | 45 | 40 | 2 |
| apps/storybook | 35 | 32 | 0 |
| packages/shell | 32 | 24 | 5 |
| packages/widgets | 18 | 12 | 4 |
| packages/next-shared | 15 | 12 | 3 |

## Frontend structure (what WS3 migrates)

- `apps/money-tracker/src/app/[locale]/{transactions(95 files), dashboard(41), categories(20), onboarding(14), settings(12), sign-in, sign-up, components(17)}`. Each route has its own `components/<kebab>/Pascal.tsx` with co-located scss, tests and `hooks/`.
- `src/actions/` is flat with 36 files: `fetch-*` reads and `'use server'` mutations returning `ActionState`.
- Other folders: `src/components/{bulk-delete,month-navigator,transaction-import}`, `utils/`, `constants/`, `hooks/`, `i18n/`, `proxy.ts`. Messages are split per namespace in `messages/{en,uk}/*.json`.
- `packages/ui`: `atoms(45)`, `molecules(41)`, `styles/tokens` (M3 tokens, SCSS modules).
- `packages/shell`: sidebar/drawer, user menu, theme and locale switchers (7 components).
- `packages/widgets`: auth forms + auth client (better-auth).
- `packages/shared`: `constants`, `types`, `utils`, `generated` (hey-api SDK, `*ApiService` classes, client-fetch).
- `packages/next-shared`: client factories (`createServerApiClient`), i18n routing, `ActionState` type.
- The intended import direction (shared → ui → widgets/shell → apps; Next only in next-shared) **is followed today but enforced by nothing**. No boundary rules, no `no-restricted-imports`.

## API structure

- `apps/api/src/modules/{analytics,health,transaction-categories,transactions,users}`, each with module/controller/service/repository + `dtos/`.
- `drizzle-orm` is imported only in repositories, so D7 holds, but only by convention.
- OpenAPI pipeline: `api build` → `emit-openapi` → `shared generate:client` (hey-api) → committed `src/generated`. The CI job `client-drift` checks it.

## Tooling

- oxlint (root + per-package `.oxlintrc.json` extending `packages/lint-config/configs/{base,library,next,nest}.json`), oxfmt, stylelint (`packages/stylelint-config`), strict TS (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`).
- husky + lint-staged + commitlint.
- CI (`.github/workflows/ci.yml`): lint, fmt-check, type-check, stylelint, build, test, i18n-parity, client-drift. No remote turbo cache.
- **No e2e tests**. The root `test:e2e` maps to no package task. Visual QA was manual via playwright-cli.

## Dependencies (outdated, from `pnpm outdated -r`)

- Majors behind: typescript 6.0.3 → 7.1, vitest 4 → 5, @nestjs/* 11 → 12, storybook 10 → 11, vite 7 → 8, stylelint 17 → 18 (+ configs), sass 1.100 → 2.2, jsdom 29 → 31, @hookform/resolvers 5 → 7, nestjs-pino 4 → 5, helmet 8 → 9, unplugin-swc 1 → 2.
- Minor/patch: next 16.2.7 → 16.5.x, react 19.2.7 → 19.3.x, next-intl 4.13 → 4.17, zod 4.4 → 4.6, better-auth 1.6 → 1.7, turbo 2.9 → 2.11, drizzle 0.45.2 → 0.45.4, **oxlint 1.69 → 1.98**, **oxfmt 0.54 → 0.83** (0.x, so expect breaks), Radix, lucide, recharts, testcontainers, etc.
- Node is pinned to 22.15.0 in `.nvmrc`, root `engines`, `.github/actions/env-versions/action.yml` and both Dockerfiles. The local machine runs Node 24, so every command warns. Target: Node 26 LTS (T-27).
- **No pnpm catalog.** React, TS, vitest, oxlint, sass, jsdom, testing-library, next-intl, zod, better-auth and RHF are repeated across 3–10 manifests. `pnpm-workspace.yaml` → `minimumReleaseAgeExclude` lists exact versions that must be edited by hand on each bump.

## AI setup

| Item | State | Problem |
|---|---|---|
| `CLAUDE.md` (59 lines) | Hard rules + conventions | "(Story 1.4+)" notes are stale. It points to `_bmad-output/.../architecture.md` as the pattern authority and to `example/`, which does not exist on disk |
| `.claude/agents/` | 23 generic third-party agents, about 300 lines each, 6,862 lines in total | Not tailored. Reviewers have Write/Edit. `seo-specialist`, `legacy-modernizer` and `readme-generator` are irrelevant |
| `.claude/commands/` | `find-improvements`, `fix-improvements`, `fix-issue`, `review-pr` | `IMPROVEMENTS.md` does not exist, so two commands are broken |
| `.claude/rules/` | 7 files, 340 lines | `nestjs-apis.md` is generic, scoped to `**/*.ts` (loads for frontend too) and contradicts `javascript.md` (named functions vs arrow functions, no default exports vs Next pages). `react.md` points to the non-existent `rsc-api.ts`/`server-api.ts`. `i18n.md` contradicts hard rule 4 (`en.json` vs split messages). Several rules restate linter rules |
| `.claude/skills/` | 56 dirs (~60k lines): 44 BMAD + third-party (superpowers ×2, anthropics ×2, vercel ×3, ui-ux-pro-max) + custom (`story-cycle`, `review-comments`, `create-pr`, `project-context` stub) | Huge descriptions load every session |
| `.agents/skills/` | 389 files | Byte-identical duplicate of `.claude/skills` |
| `_bmad/` | 24 files; `config.user.toml` committed (personal) | — |
| `_bmad-output/` | 621 files, **32 MB** (547 visual-QA PNGs = 29 MB), 40 story files, epics, architecture.md | Archive (T-20) |
| `.claude/settings.json` | PostToolUse format hook (OK). Broad allow: `Edit(**)`, `Write(**)`, `Bash(pnpm *)` | Tighten. Add a deny for `--no-verify` |
| `settings.local.json` | 100 allow rules incl. `Bash(git *)`, `Bash(python3 *)` and many one-off sed/awk leftovers | Clean |
| `.coderabbit.yaml` | 3.9 KB | Says "no PascalCase filenames" (contradicts the convention) and `en.json`/`uk.json` |
| User auto-memory | 33 files | Several are obsolete: `example/` repo, BMAD story-cycle, epic-2 story notes |

## Red flags

- No committed `.env` (only `.env.example`). Good.
- `docker compose up --build` was broken by the `SEED_OPERATOR_PASSWORD` build-time requirement (memory `docker-api-build-needs-seed-operator-password`). Re-verify in DEP-01.
