# WS3 — Architecture migration (FSD + Ports & Adapters)

**Sources:**

- `_sources/arch-2-approach.md`: the target spec. Start with "Цільова структура" (line ~445) and "Правила побудови".
- `_sources/arch-3-migration-plan.md`: waves, units, rollback, early feature work.
- Notion "механізми автоматичного контролю" (summarized below).
- The pdfaid repo: `AGENTS.md`, `docs/ai/knowledge/{target-architecture,slice-migration,feature-slice-templates,recorded-debt}.md`, `packages/lint-config/{rules,fixtures}`, `scripts/check-fixtures.mjs`.

pdfaid has 5 tenants, about 30 waves and years of legacy code. supertool has one app with about 250 frontend files. Keep the **mechanics** (layers as packages, lint contour first, descending limits, a rule only for things that exist, move whole scenarios, no behaviour change). **Compress the plan**: about 8 waves instead of 30.

## Target layers (from pdfaid, T-06)

Each layer is a workspace package and imports only layers below it. Cross-slice imports are forbidden. There are no barrel files: public API = `slice/segment/file`. Inside a segment, a file placed directly in the segment is public, and a directory named after it is private.

| Layer | Package (draft names; finalized in ARCH-01) | May import | supertool content (draft mapping) |
|---|---|---|---|
| `apps/*` | `apps/money-tracker` | `surfaces`, `app-shell` | Route files only (`app/[locale]/**/page.tsx`, `layout.tsx`, `proxy.ts` entry), tool config, messages |
| `app-shell` | `@supertool/app-shell` | everything below except `surfaces`, **plus `adapters/*`** (the only importer) | Providers, composition roots (`getServerPorts()`, `usePorts()`), proxy/middleware logic (auth gating, next-intl), i18n mechanics, theme bootstrap. From `packages/shell` (non-visual), `packages/next-shared` |
| `surfaces` | `@supertool/surfaces` | `widgets`, `features`, `entities`, `shared` | Screen composers, `ui/` + `lib/` only, no state: `dashboard`, `transactions`, `transactions-by-category`, `categories`, `import`, `onboarding`, `settings`, `landing`, `sign-in`, `sign-up` |
| `widgets` | `@supertool/widgets` (**new** layer; the old `packages/widgets` is legacy) | `features`, `entities`, `shared` | Composite blocks reused by several surfaces: app sidebar/drawer, user menu (from `packages/shell` visual parts), month navigator, dashboard cards? (decide in ARCH-01) |
| `features` | `@supertool/features` | `entities`, `shared` | Slices with `ui → model → api → lib`: `auth` (from `packages/widgets`), `transaction-entry`, `transaction-edit`, `transactions-list` (filters, sort, search, grouped cards), `bulk-delete`, `transactions-import`, `transactions-export`, `categories-manage`, `category-picker` (two-pane cascade), `analytics-*` (summary, breakdown, trend, top-categories, daily-spending), `onboarding`, `profile` (names), `change-password`, `delete-account`, `period-select` |
| `entities` | `@supertool/entities` | `shared` | `transaction`, `category`, `session`/`user`, `period`. Types, mappers, entity UI atoms (amount display, category chip) |
| `shared` | `@supertool/core`, `@supertool/lib`, `@supertool/config`, `@supertool/ui` (one package per segment under `packages/shared/`) | `core` imports nothing; `config` → `core`; `lib` → `core`, `config`; `ui` → `core/primitives` only (no ports, no entities) | `core`: ports, `app-error`, primitives (**money-as-string utils**, date `YYYY-MM-DD` utils), API contract types (`api-contract/`, T-16). `config`: constants (pagination bounds), routes, tools registry. `lib`: `createStrictContext`, ports-context, `ActionState`. `ui`: today's `packages/ui` (Base UI after DEP-09, SCSS tokens) |
| `adapters/*` (wing) | `@supertool/adapter-<name>` | `@supertool/core` only | `env` (the only `process.env`), `backend-api` (hey-api SDK + fetch client, T-16), `auth` (better-auth client), `cookies` (next/headers + client cookies, if used), `key-value-store` (if localStorage is used), `error-reporter` (console/pino-browser now, Sentry-ready). ARCH-01 confirms the list by grepping actual vendor usage |

Tooling packages stay outside the stack: `lint-config`, `stylelint-config`, `typescript-config`.

**Next.js-specific code.** In pdfaid, app-shell owns middleware/providers. Today `next-shared` is "the only package allowed to import Next". In the target, Next imports are allowed in `apps`, `app-shell`, `surfaces` and `features/*/ui` (server components) and are enforced per layer. ARCH-01 writes down the exact allow-list.

**State (T-15): no Effector; zustand only when needed, stores only in `features/*/model`.** The app is server-first: RSC reads via ports, mutations via server actions. Server actions live in the slice's `api/` segment; ARCH-01 confirms this.

## The enforcement contour (Wave 0, ARCH-02)

From "механізми автоматичного контролю", adapted: oxlint JS plugins instead of eslint-plugin-boundaries, as in pdfaid.

| Invariant | Mechanism |
|---|---|
| Layer direction (`features ↛ surfaces`, …) | Rule `package-boundaries` (package map) **+** `package.json` declarations (pnpm strict resolution) |
| Unclassified package / file | `package-boundaries/unclassified-package`; `features-boundaries/slice-segments` (only `ui/ model/ api/ lib/`; banned dirs `components/ hooks/ types/ utils/ helpers/ constants/`) |
| Slice isolation | `features-boundaries/no-cross-slice-import` |
| Import depth / private access | `features-boundaries/private-access`, `slice-public-api` |
| Segment direction `ui → model → api → lib` | `features-boundaries/segment-direction` |
| No Effector anywhere | `state-boundaries/no-effector` (bans `effector*` imports repo-wide, T-15) |
| zustand stores only in `model` | `features-boundaries/segment-store` (`zustand` imports only in `features/*/model`) |
| Surfaces: no state | `surfaces-boundaries/segments` (`ui/ lib/` only), no `useState`-backed stores beyond local UI state |
| Vendor isolation | `adapter-boundaries/*`: `process.env` only in `adapter-env`; `localStorage`/`sessionStorage` only in `adapter-key-value-store`; `document.cookie` / `next/headers` cookies only in `adapter-cookies`; `@hey-api/*` + generated SDK only in `adapter-backend-api`; `better-auth/*` only in `adapter-auth`; `@base-ui/*` only in `shared/ui` |
| `core` has no React; `ui` has no ports/entities | package declarations + rule |
| `createContext` only through the factory | `strict-context/no-direct-create-context` |
| Hook does not decide UI reactions (toasts) | `features-boundaries/private-hook-reactions` (AST: `use[A-Z]` names) |
| Server/client boundary | `import 'server-only'` / `'client-only'` (enforced by `next build`) |
| No inline disables of migration rules | fixtures check: a disable that suppresses nothing fails; lowered rules must be allow-listed |

**Acceptance of Wave 0:**

- **Negative fixtures.** `packages/lint-config/fixtures/<rule>/{bad,good}` + `scripts/check-fixtures.mjs`, which fails if a bad fixture produces no error (T-08).
- **Descending limits.** Per-package `oxlint-suppressions.json` measured per rule. The count may only go down, a stale entry fails CI, and `--suppress-all` is never used.
- **Where checks run.** IDE → pre-push → CI (blocking). Not pre-commit.

## Waves (compressed for supertool)

| Wave | Card | Content | Parallel? |
|---|---|---|---|
| 0 | ARCH-02 | Contour: plugin infra, fixtures harness, rules, suppressions baseline, pre-push, CI job | Sub-tasks 02b/c/d in parallel after 02a |
| — | ARCH-03 | e2e + visual safety net (Playwright) for every key flow | Independent; early |
| 1 | ARCH-04 | `shared/{core,lib,config,ui}`; move `packages/ui` → `shared/ui`; split `packages/shared` | Sequential (many imports) |
| 2 | ARCH-05 | Ports + adapters (env first; then backend-api, auth, cookies, kv, error-reporter) | One adapter per sub-task, parallel after env |
| 3 | ARCH-06 | Entities | Parallel per entity |
| 4a | ARCH-07 | Feature-slice skill + one reference slice (from pdfaid "early work with features": new code goes to `features/*` as early as possible) | — |
| 4b | ARCH-08 | All feature slices | **Highly parallel**, one slice per agent. This is the SDD pilot backlog |
| 5 | ARCH-09 | Widgets (new), surfaces, app-shell, thin `apps/money-tracker`; dissolve `packages/shell`, `packages/next-shared`, old `packages/widgets` | Surfaces in parallel |
| 6 | ARCH-10 | Close the contour: no legacy packages, no suppressions, remove legacy rules from AGENTS.md | — |
| any | ARCH-11 | API layering rules (controller → service → repository; drizzle only in repositories; explicit `@Inject`) | Anytime after 02a |

**Every wave's acceptance criteria include:**

1. its lint rules are active, or its suppressions shrink;
2. the nested `AGENTS.md` (+ a `CLAUDE.md` with `@AGENTS.md`) of every package it creates or changes is written or updated (T-09);
3. the e2e suite is green, and visual QA in both themes is done for UI-touching waves;
4. no behaviour change, unless the card says otherwise.

## Migration rules (from pdfaid `slice-migration.md`)

- **Scope.** Move a whole scenario at once, and delete the legacy code in the same task.
- **No behaviour change.** Move first, reshape second, in separate commits.
- **Read, never copy.** A new slice may read an old source directly (sanctioned debt, recorded in the package's "Debt by slice" table) but never duplicates it.
- **Plan first.** The plan lists an **Inventory** (sources, consumers, tests, message keys, lint exceptions) and a **Mapping** table (one row per source file) before any code moves.
- **Commit order:** `git mv` → switch consumers → reshape → delete → update the debt table.
- **i18n.** Message namespaces move with the slice. en/uk parity must hold.
