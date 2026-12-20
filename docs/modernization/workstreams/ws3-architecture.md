# WS3 — Architecture migration (FSD + Ports & Adapters)

**Sources:**

- `_sources/arch-2-approach.md`: the target spec. Start with "Цільова структура" (line ~445) and "Правила побудови".
- `_sources/arch-3-migration-plan.md`: waves, units, rollback, early feature work.
- Notion "механізми автоматичного контролю" (summarized below).
- The pdfaid repo: `AGENTS.md`, `docs/ai/knowledge/{target-architecture,slice-migration,feature-slice-templates,recorded-debt}.md`, `packages/lint-config/{rules,fixtures}`, `scripts/check-fixtures.mjs`.

pdfaid has 5 tenants, about 30 waves and years of legacy code. supertool has one app with about 250 frontend files. Keep the **mechanics** (layers as packages, lint contour first, descending limits, a rule only for things that exist, move whole scenarios, no behaviour change). **Compress the plan**: about 8 waves instead of 30.

## Target layers (from pdfaid, T-06; finalized by ARCH-01)

**The binding description is [`docs/architecture/target-architecture.md`](../../architecture/target-architecture.md)** (pattern authority; decisions T-40 … T-56). The per-file mapping is its appendix, [`inventory.md`](../../architecture/inventory.md). The table below is the summary; where the two differ, the architecture doc wins.

Each layer is a workspace package and imports only layers below it. Cross-slice imports are forbidden with no exception. There are no barrel files: public API = `slice/segment/file`. Inside a segment, a file placed directly in the segment is public, and a directory named after it is private.

| Layer | Package | May import | supertool content |
|---|---|---|---|
| `apps/*` | `apps/money-tracker` | `surfaces`, `app-shell`, `config` (typed `legacy-app`, importing everything, until ARCH-10) | Route files only (`app/[locale]/**/page.tsx`, `layout.tsx`, the `proxy.ts` and `i18n/request.ts` entries), tool config, messages |
| `app-shell` | `@supertool/app-shell` | everything below except `surfaces`, **plus `adapter-*`** (the only importer) | Providers, composition roots (`createServerPorts()`, `getServerPorts()`, `PortsProvider`, proxy ports), the `'use server'` bindings (`server-actions/`, T-40), proxy factory (auth gating, next-intl), i18n mechanics, route guards, document shell |
| `surfaces` | `@supertool/surfaces` | `widgets`, `features`, `entities`, `shared` | 7 screen groups, `ui/` + `lib/` only, no state, no port calls: `landing`, `auth`, `onboarding`, `dashboard`, `transactions`, `categories`, `settings`; one public entry per route |
| `widgets` | `@supertool/widgets` (**new** layer; the old `packages/widgets` is legacy) | `features`, `entities`, `shared` | One slice: `app-frame` (today's `packages/shell`). Segments `ui`, `model`, `lib` |
| `features` | `@supertool/features` | `entities`, `shared` | 14 slices, direction `ui → api → model → lib` (T-47): `auth`, `onboarding`, `analytics`, `transactions-list`, `transactions-by-category`, `transaction-form`, `transaction-delete`, `bulk-delete`, `transactions-import`, `transactions-export`, `period-select`, `categories-manage`, `profile`, `delete-account` |
| `entities` | `@supertool/entities` | `shared` | `transaction`, `category` (with the `CategoryPicker` UI atom), `period` (with first-run auto-fit), `session`. Types, pure rules, shared reads, UI atoms; no mutation, no store |
| `shared` | `@supertool/core`, `@supertool/config`, `@supertool/lib`, `@supertool/ui` (one package per segment under `packages/shared/`) | `core` imports nothing; `config` → `core`; `lib` → `core`, `config`; `ui` → `core/primitives` and `lib/strict-context` only | `core`: ports, `app-error` (with `ErrorCode`), primitives (**money-as-string utils**, date `YYYY-MM-DD` utils), API contract types (`api-contract/`, T-16). `config`: routes, locales, namespaces, tools registry, limits shared with the API. `lib`: `createStrictContext`, ports-context, `ActionState`, `i18n-navigation` (T-45). `ui`: today's `packages/ui` (Base UI after DEP-09, SCSS tokens). `core` and `config` are dual packages that `apps/api` may import (T-44) |
| `adapters/*` (wing) | `@supertool/adapter-<name>` | `@supertool/core` only | `env` (the only `process.env` besides root `*.config.ts`, T-48), `backend-api` (hey-api SDK + fetch client behind `BackendApi`, T-16 / T-41), `auth` (better-auth client, session-cookie check and purge), `error-reporter` (console, T-46). **No** `cookies` and **no** `key-value-store` adapter: the inventory found no use; their ban rules are active anyway |

Tooling packages stay outside the stack: `lint-config`, `stylelint-config`, `typescript-config`, `port-fakes` (T-52), and the tooling apps `storybook` (T-55) and `e2e`.

**Next.js-specific code.** The per-module allow-list is §6 of the architecture doc: `next/headers` only in `app-shell/src/composition`, `next/cache` only in `features/*/api`, `next/navigation` and next-intl in `ui` segments, and never in `core`, `config`, `ui`, `model`, `lib` or adapters (`lib/i18n-navigation` is the one exception).

**State (T-15): no Effector; zustand only when needed, stores only in `features/*/model`.** The app is server-first: RSC reads and server actions get ports as parameters. Readers and action factories live in the slice's `api/` segment; the `'use server'` bindings live in `app-shell` (T-40).

**Behaviour specs (T-56).** Each slice migration writes the baseline spec of the behaviour it moves into `docs/specs/<capability>/spec.md`; the slice → capability map is §15 of the architecture doc.

## The enforcement contour (Wave 0, ARCH-02)

From "механізми автоматичного контролю", adapted: oxlint JS plugins instead of eslint-plugin-boundaries, as in pdfaid.

The full list — one row per invariant with its rule ID and fixture names — is §14 of the architecture doc. Summary:

| Invariant | Rule |
|---|---|
| Layer direction, adapter isolation, sub-path narrowings | `package-boundaries/{layer-direction,unclassified-package,declared-dependencies,adapter-isolation,shared-subpaths}` **+** `package.json` declarations (pnpm strict resolution) |
| Slice isolation, import depth, private access | `slice-boundaries/{no-cross-slice-import,slice-public-api,private-access,no-barrel-files}` |
| Allowed segments per layer; banned dirs `components/ hooks/ types/ utils/ helpers/ constants/` | `slice-boundaries/slice-segments` |
| Segment direction `ui → api → model → lib` and external imports per segment | `slice-boundaries/{segment-direction,segment-imports}` |
| Surfaces: no state, no transport | `surfaces-boundaries/no-state-no-transport` |
| No Effector anywhere; zustand stores only in `features/*/model` | `state-boundaries/{no-effector,segment-store}` |
| Vendor isolation | `adapter-boundaries/{process-env,web-storage,cookies,backend-sdk,auth-sdk,ui-vendors,console}` |
| Next.js modules only where allowed; `'use server'` only in `app-shell/src/server-actions`; `server-only` markers | `next-boundaries/{allowed-modules,use-server-placement,server-only-marker}` |
| `createContext` only through the factory | `strict-context/no-direct-create-context` |
| Hook does not decide UI reactions | `slice-boundaries/hook-reactions` |
| No inline disables of architecture rules; the architecture config keeps every rule at `error`; violation limits only descend | `contour/no-unsanctioned-disable`, `contour/config-severity`, `contour/suppressions-descend` |
| API layering, module isolation, explicit `@Inject`, money as string, import fence (ARCH-11) | `api-boundaries/{layer-direction,module-isolation,explicit-inject,money-string,shared-imports}` |

**Acceptance of Wave 0:**

- **Negative fixtures.** `packages/lint-config/fixtures/<rule>/{bad,good}` + `scripts/check-fixtures.mjs`, which fails if a bad fixture produces no error (T-08).
- **Descending limits.** Our own counter, not oxlint's suppression file (T-62; oxlint 1.98.0 has no `--suppress-rule`). The architecture rules run in a separate oxlint invocation; a script counts the violations per package and rule and compares them with `packages/lint-config/architecture-limits.json`. A count above its limit fails, a count below it fails until the limit is lowered (`pnpm lint:arch:lower-limits`, downwards only), and `--suppress-all` is never used.
- **Where checks run.** IDE → pre-push → CI (blocking). Not pre-commit.

## Waves (compressed for supertool)

| Wave | Card | Content | Parallel? |
|---|---|---|---|
| 0 | ARCH-02 | Contour: plugin infra, fixtures harness, rules, suppressions baseline, pre-push, CI job | Sub-tasks 02b/c/d in parallel after 02a |
| — | ARCH-03 | e2e + visual safety net (Playwright) for every key flow | Independent; early |
| 1 | ARCH-04 | `exports` spike, then `04a` ui move, `04b` core, `04c` config (+ `apps/api` imports), `04d` lib | Sequential (many imports) |
| 2 | ARCH-05 | `05a` env + app-shell skeleton; `05b` error-reporter, `05c` backend-api (+ `api-contract` split), `05d` auth; `05e` port-fakes | 05b–05d parallel after 05a |
| 3 | ARCH-06 | Entities: period, category, transaction, session | Parallel per entity after the skeleton |
| 4a | ARCH-07 | Feature-slice skill + reference slices `transactions-export`, then `transaction-delete` (T-51), each with its baseline spec | — |
| 4b | ARCH-08 | The 12 remaining slices: group 1 (leaves), then group 2 (`transactions-list`, `transactions-by-category`, `onboarding`) | **Highly parallel** within a group, one slice per agent. This is the SDD pilot backlog |
| 5 | ARCH-09 | `09a` widgets (`app-frame`), `09b` 7 surfaces, `09c` app-shell, `09d` thin app; delete `packages/shell`, `packages/next-shared` | Surfaces in parallel |
| 6 | ARCH-10 | Close the contour: no legacy packages, no suppressions, `legacy-app` → `app`, remove legacy rules from AGENTS.md | — |
| any | ARCH-11 | API layering rules (controller → service → repository; drizzle only in repositories; explicit `@Inject`; import fence) | Anytime after 02a |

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
- **i18n.** The slice's keys move into its own namespace (T-49). en/uk parity must hold.
- **Baseline spec.** The slice PR documents the migrated behaviour in `docs/specs/<capability>/spec.md` (T-56).
- **Knowledge delta.** A PR that changes how the system is built updates the architecture doc, the nested `AGENTS.md` and `decisions.md`, or states `Knowledge delta: none` (`docs/sdd/spec.md` §9.4).
