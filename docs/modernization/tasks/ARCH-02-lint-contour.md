---
id: ARCH-02
title: Wave 0 — enforcement contour (oxlint JS plugins, negative fixtures, suppressions, CI)
workstream: WS3
status: done
depends_on: [ARCH-01, DEP-02]
touches: [packages/lint-config/, scripts/check-fixtures.mjs, scripts/check-architecture.mjs, scripts/ops/, "**/.oxlintrc.json", .husky/pre-push, .github/workflows/ci.yml, package.json]
size: L
human_gate: false
---
## Goal
Make every architectural invariant of `docs/architecture/target-architecture.md` a blocking machine check before any code moves. A rule counts as done only when its negative fixture fails (T-08).

## Context
- `docs/architecture/target-architecture.md` §2 (allowed edges), §3 (segments, public API), §6 (Next.js allow-list) and **§14 (the rule table: rule IDs and fixture names; rows 1–29 are this card)**.
- `workstreams/ws3-architecture.md` → "The enforcement contour"
- Notion "механізми автоматичного контролю" (summarized in ws3): false-green rules, a separate rule ID for every rule, a descending limit per rule, and stale limits fail CI. The Notion text assumes `--suppress-rule`, which oxlint 1.98.0 does not have; T-62 replaces it with our own counter.
- pdfaid `packages/lint-config/rules/*`, `packages/lint-config/fixtures/`, `scripts/check-fixtures.mjs`, `oxlint/base.oxlintrc.json`. Learn the shape from them; write our own code (T-19).
- The `jsPlugins` config shape reported by DEP-02.
- Decisions: T-62 (descending limits by our own counter), T-40 (`'use server'` placement), T-44 (API import fence — implemented by ARCH-11), T-45, T-46, T-47, T-48, T-50, T-53, T-55.

## Sub-tasks
- **02a — Infrastructure (first).**
  - A JS-plugin package inside `packages/lint-config` (or `packages/lint-config/rules/`).
  - The fixture harness `scripts/check-fixtures.mjs`. For each rule it lints `fixtures/<rule-id>/bad/**` and `good/**`, and fails if a bad fixture produces no error, or if a good one produces any error.
  - `contour/no-unsanctioned-disable` (row 28), the config check `contour/config-severity` (row 28a) and the limits script `contour/suppressions-descend` (row 29, T-62).
  - The pre-push hook and the CI job `arch-contour`.
  - `pnpm lint:arch:lower-limits` (what the first draft called `lint:prune-suppressions`) and `pnpm lint:arch:summary`.
  - **Done, see "Outcome — 02a".**
- **02b — `package-boundaries`** (rows 1–5).
  - The package map with the allowed edges of §2, including the package types `legacy-app` (for `apps/money-tracker` until ARCH-10), `tooling-app` (`apps/storybook`, T-55) and `test-tooling` (`@supertool/port-fakes`, T-52), plus `unclassified-package`.
  - `declared-dependencies`: every package declares in `package.json` only the dependencies the graph allows.
  - `adapter-isolation` and the sub-path narrowings of `shared-subpaths`.
  - **Done, see "Outcome — 02b".**
- **02c — slice and segment rules** (rows 6–15, 26, 27):
  - `slice-boundaries/no-cross-slice-import`, `slice-public-api`, `private-access`, `slice-segments` (allowed segments per layer + banned directory names), `segment-direction` (**`ui → api → model → lib`**, T-47), `segment-imports` (external imports per segment), `no-barrel-files`, `hook-reactions`;
  - `surfaces-boundaries/no-state-no-transport`;
  - `state-boundaries/no-effector` (repo-wide, T-15) and `state-boundaries/segment-store` (zustand only in `features/*/model`);
  - `strict-context/no-direct-create-context` (T-53).
  - **Done, see "Outcome — 02c".**
- **02d — vendor and framework isolation** (rows 16–25):
  - `adapter-boundaries/process-env`: only `adapter-env` and root-level `*.config.ts` files (T-48);
  - `adapter-boundaries/web-storage` and `adapter-boundaries/cookies`: `localStorage` / `sessionStorage` / `document.cookie` are banned everywhere, with no adapter exception (no such adapter exists); `next/headers` only in `app-shell/src/composition`;
  - `adapter-boundaries/backend-sdk`: `@hey-api/*` and the generated SDK only in `adapter-backend-api`; no raw `fetch` to `/api/`;
  - `adapter-boundaries/auth-sdk`: `better-auth` only in `adapter-auth`;
  - `adapter-boundaries/ui-vendors`: the allow-lists of T-50 (`@base-ui/*` only in `shared/ui`, from DEP-09d);
  - `adapter-boundaries/console`: only `adapter-error-reporter` and scripts (T-46);
  - `next-boundaries/allowed-modules` (the table of §6, T-45), `use-server-placement` (T-40), `server-only-marker`.
  - **Done, see "Outcome — 02d".**
- **02e — follow-ups from AI-02**: any prose conventions that can become rules, such as `FC<Props>`.
  - **Done, see "Outcome — 02e".**

02b, 02c and 02d can run in parallel once 02a is merged.

**Rules for target paths that don't exist yet are active from day one.** Rules that hit existing legacy code are measured per package and rule into `packages/lint-config/architecture-limits.json` (T-62). Those are descending limits: a limit is added only in the PR that introduces its rule and is never raised afterwards. Never use `--suppress-all`.

## Acceptance criteria
- Every row 1–29 of §14 has its rule ID and the listed bad and good fixtures. `check-fixtures` is green. A rule or fixture that had to change name or scope updates §14 in the same PR (knowledge delta).
- Disable-comment abuse is covered by fixtures for every bypass form.
- The baseline limits are committed and printed by a summary script (`pnpm lint:arch:summary`).
- Lint runs on pre-push and in CI and blocks.
- A nested `packages/lint-config/AGENTS.md` explains how to add a rule and its fixture (T-09).

## Verification
`node scripts/check-fixtures.mjs`, `pnpm lint:arch`, `pnpm lint --force`. Also introduce one deliberate violation in a scratch commit and show that CI goes red.

## Outcome — 02a (2026-12-21)

Everything is in `packages/lint-config`; `packages/lint-config/AGENTS.md` is the working guide for 02b, 02c and 02d.

### Plugin layout
- `rules/registry.mjs` holds `CHECK_LIST`: every check by id, either a lint rule (`kind: lint`) or a script check (`kind: script`).
- `rules/<namespace>/<rule-name>.mjs` is one rule; `plugins/<namespace>.mjs` is the `jsPlugins` entry of a namespace (oxlint gives a plugin one name, so each rule prefix of §14 is its own entry, built from the registry).
- `configs/architecture.json` is the config of the contour run: `jsPlugins`, no built-in plugins, every architecture rule at `"error"`. The ordinary configs (`base.json` and the others) do not load the plugins, so `pnpm lint`, lint-staged and the editor are unchanged.
- API proven on oxlint 1.98.0: a rule is `{ meta, create(context) }` with ESLint-style visitors; `context.sourceCode.getAllComments()`, `context.filename`, `context.cwd` and `context.options` work; a rule with options needs `meta.schema`. No `@oxlint/plugins` dependency is needed for this shape.

### Harness contract (`scripts/check-fixtures.mjs`, `pnpm lint:arch:fixtures`)
- For every check of the registry it reads `fixtures/<namespace>/<rule-name>/{bad,good}/<case>`; a case is a file or a directory.
- A lint check is linted by oxlint with only that rule switched on (plus the fixture-only `contour-fixture/marker`), with the options of `options.json`. A file case runs with the rule's fixture directory as working directory, a directory case with the case directory (a miniature repo).
- It fails when a bad case yields no error **of that rule**, when a good case yields any error, when a check has no bad or no good case, when a fixture directory belongs to no registered check, and for any diagnostic that is not of an architecture rule (a fixture that does not parse).
- A script check provides `checkFixtureCase({ path })` and gets `.json` cases.
- Now: 3 checks, 46 bad and 9 good cases.

### `contour/no-unsanctioned-disable` (row 28)
- Forbids a disable comment without a rule list everywhere, a disable comment that names an architecture rule without an allow-list entry `{ rule, file, reason }`, and an allow-listed one that suppresses nothing.
- The forms were probed on oxlint 1.98.0. Honoured, and each a bad fixture: `oxlint-` and `eslint-` prefix; `disable`, `-next-line`, `-line`; line and block comments (a line comment `// oxlint-disable` is file-level too); no space after `//`; rule lists separated by commas, spaces or new lines; a `-- reason` (everything after the first `--`); JSX comments; `.mjs` files. Not honoured by oxlint: upper case, `/** … */`, a bare rule name without the plugin prefix, `*` or `all`. The matcher is wider than oxlint on purpose.
- **A disable comment suppresses the reports of a JS-plugin rule too**, so a rule that reported on the comment would be switched off by the very `/* oxlint-disable */` it looks for. A report without a span (line 1, column 0, zero length) is not suppressed, so the rule reports there and puts the real line into the message. The `blanket-*` fixtures guard this behaviour across oxlint upgrades.
- "Suppresses nothing" comes from `--report-unused-disable-directives-severity error` in the contour run: the runner keeps the unused-directive diagnostics that name an architecture rule and drops the rest (the ordinary rules are off in this run, so their disable comments are all unused there).
- The "config that lowers a rule's severity" half of the old row 28 became the script check `contour/config-severity` (row 28a). It has no allow-list: with limits there is no reason to lower a severity.

### Limits (row 29, T-62)
- `pnpm lint:arch` (`scripts/check-architecture.mjs`) runs oxlint once over the repo with `configs/architecture.json`, `--disable-nested-config` and JSON output, counts the violations per (package directory, rule) and compares them with `packages/lint-config/architecture-limits.json`. A file outside every package counts for `"."`.
- Above the limit or no limit: fail. Below the limit: fail until `pnpm lint:arch:lower-limits` rewrites the file (it only lowers and removes; it never raises or adds). Unknown package, unknown rule, or a limit that is not an integer of 1 or more: fail.
- `pnpm lint:arch:summary` prints count and limit per package and rule; `--list` adds every violation.
- **The baseline is empty** (`{}`): the repo has no disable comment without a rule list and none for an architecture rule (about 700 files linted).
- **Accepted weakness:** counts are not tied to lines. Fixing one violation and adding another in the same package and rule goes unnoticed.
- The run fails closed: zero linted files, output that is not JSON (a plugin that does not load), or a diagnostic that is not of an architecture rule is a failure.

### Where it runs
- **pre-push:** `scripts/ops/pre-push.mjs` runs the harness and the limits check before e2e for any pushed code change, and rejects the push when they fail. e2e runs as before.
- **CI:** job `arch-contour`, part of `scripts/ops/changed-areas.mjs` (runs for any code path, like `lint`) and therefore of `ci-ok`.
- `pnpm test` runs the unit tests of `@supertool/lint-config`, which include the committed fixtures and mutations of them (a bad fixture that stops failing, a good one that starts, a fixture that does not parse, removed fixtures, an unregistered fixture directory).

### Negative proof
- **Green:** PR #98, run `50694192089`: all twelve jobs passed, `arch-contour` and `ci-ok` included.
- **Red, at the pre-push hook:** a scratch commit added `packages/shell/src/contour-negative-proof.ts` with `// oxlint-disable-next-line contour/no-unsanctioned-disable`. A normal `git push` was rejected: "packages/shell: contour/no-unsanctioned-disable has 2 violations, the limit is 0", then "pre-push: push rejected, the architecture contour did not pass" and `husky - pre-push script failed (code 1)`. The commit was reverted.
- **Not shown on CI:** the hook stops the violation before it reaches GitHub, and `--no-verify` is forbidden for agents, so the card's "show that CI goes red" was not possible for 02a. CI runs the same two commands (`pnpm lint:arch:fixtures`, `pnpm lint:arch`), and `ci-ok.test.mjs` covers a failed, cancelled, skipped and missing `arch-contour`. The owner can add the CI proof with one `--no-verify` push.

### How 02b, 02c and 02d add a rule
`packages/lint-config/AGENTS.md` → "Add a rule": rule file, registry entry, plugin entry for a new namespace, `"error"` in `configs/architecture.json`, fixtures, then the measured limits by hand in the same PR if the rule hits legacy code.

### Changes to §14
- Row 28: scope and fixture names rewritten to what the rule does (see above).
- Row 28a is new: `contour/config-severity`.
- Row 29: fixtures are `grown-count`, `missing-limit`, `stale-limit`, `stale-limit-all-fixed`, `moved-between-rules`, `unknown-package`, `unknown-rule`, `zero-limit`, `fractional-limit` (bad) and `equal-count`, `empty-limits` (good). `shrunk-count` is gone: under T-62 a count below its limit fails until the limit is lowered.

### Deviations
- `arch-contour` runs for any code path, not only `apps/**`, `packages/**` and the lint config as the DEP-10 map proposed: the run also lints `scripts/**` and root config files, and erring on running is the rule of that map.
- `@supertool/lint-config` got `vitest` (catalog version, no new dependency in the repo) as a dev dependency for its unit tests; the lockfile gained its importer entry and one more peer variant of `vite`/`vitest`.
- `.claude/rules` forbids comments in code; the fixtures are full of comments because disable comments are their subject.

### Owner decisions on 02a (2026-12-21)
- **No CI negative proof through `--no-verify`.** The hook rejection above stands as the proof for 02a. The first real violation in 02b–02d shows the red `arch-contour` job; nobody pushes with `--no-verify` to stage it.
- **The wider scope of `arch-contour` is accepted.** It runs for any code path, which is wider than the path map approved in DEP-10; the run also lints `scripts/**` and the root config files.
- **Editor feedback is decided after 02b–02d.** Until then the architecture rules stay in the separate contour run and out of `base.json`.

## Outcome — 02b (2026-12-21)

Rows 1–5 of §14 are in `packages/lint-config/rules/package-boundaries/`; the map is `package-map.mjs`. `packages/lint-config/AGENTS.md` → "Package boundaries" is the working guide.

### Rules
- **Lint rules** (`layer-direction`, `adapter-isolation`, `shared-subpaths`) visit `import`, `export … from`, `import()` and `require()` with a string literal. The importer's package is the nearest `package.json` below the working directory; a `@supertool/<name>` specifier is typed by name, a relative specifier that lands in another package counts as an import of that package.
- **One import, one rule.** `layer-direction` checks package-level edges only; every edge to or from an adapter is `adapter-isolation`'s, every sub-path qualifier (`ui` → `core/src/primitives` and `lib/src/strict-context`, Storybook → the `ui` segment, `ports-context`) is `shared-subpaths`'s. `layer-direction` skips `apps/api`, whose imports are row 34 (ARCH-11).
- **`unclassified-package` and `declared-dependencies` are script checks**, not lint rules: oxlint does not lint `package.json`, and a per-file lint report would count a package once per file. The registry got an optional `checkRepo({ repoRoot })` on script checks; `pnpm lint:arch` runs it and counts its findings per package and rule against the limits. Their fixtures are miniature repos with a `pnpm-workspace.yaml`.
- **`adapter-isolation` also enforces "only inside a composition root"** (§5): `app-shell` importing an adapter outside `src/composition/` fails. §14 row 4 says so now.

### Package map
- Types of §1/§2 plus the four the card names: `legacy-app` (`@supertool/money-tracker`), `tooling-app` (`@supertool/storybook`, T-55), `test-tooling` (`@supertool/port-fakes`, T-52), and no type at all for the legacy packages.
- Three more were needed to classify every workspace package; they are written into §2 ("Packages outside the table"): `api-app` (`apps/api`: `config`, `core`, T-44), `e2e-app` (`apps/e2e`: imports nothing, may declare the apps it starts), `tooling` (the config packages, `scripts/afk`, `scripts/ops`, the root: importable and declarable by everyone, imports no stack package).
- `app` has no package yet, so a package directly in `apps/<tool>` that the map does not name is `app`, following §1's `apps/<tool>` row. The name map wins, so `money-tracker` stays `legacy-app`.
- `@supertool/shared`, `@supertool/shell` and `@supertool/next-shared` are deliberately unclassified: one `unclassified-package` violation each, and every edge to them counts against `layer-direction` / `declared-dependencies`. The limits fall as ARCH-04…ARCH-09 move their code.

### Limits added (all legacy, measured with `pnpm lint:arch:summary`)
| Package | Rule | Limit | What it is |
| --- | --- | --- | --- |
| `apps/money-tracker` | `layer-direction` | 358 | 237 imports of `@supertool/shared`, 119 of `@supertool/next-shared`, 2 of `@supertool/shell` |
| `apps/money-tracker` | `declared-dependencies` | 3 | declares `shared`, `shell`, `next-shared` |
| `apps/api` | `declared-dependencies` | 1 | declares `@supertool/shared` (T-44: `config` and `core` only) |
| `packages/widgets` | `layer-direction` | 5 | imports of `@supertool/shared` |
| `packages/widgets` | `declared-dependencies` | 1 | declares `@supertool/shared` |
| `apps/storybook` | `shared-subpaths` | 2 | stories import `@supertool/widgets/src/components/…`, not a slice `ui` segment |
| `packages/shared`, `packages/shell`, `packages/next-shared` | `unclassified-package` | 1 each | legacy packages without a target type |

`adapter-isolation` and the `ports-context` / `ui` parts of `shared-subpaths` hit nothing: those paths do not exist yet.

### Changes to §14
- Row 1: scope says which import forms count, that relative imports across packages count, and what it leaves to rows 4, 5 and 34; extra bad fixtures `relative-import-across-packages`, `feature-reexports-surface`, `feature-dynamic-imports-surface`, `feature-requires-surface`, `feature-imports-unclassified-package`, `port-fakes-outside-test`, `storybook-imports-app-shell`; extra good fixtures `app-imports-surface-and-config`, `port-fakes-in-test`, `relative-import-inside-package`, `package-imports-tooling`.
- Rows 2 and 3: marked as script checks; extra fixtures `package-without-name`; `entity-declares-feature`, `port-fakes-as-dependency`, `legacy-app-declares-unclassified-package`, `adapter-declared-as-dev-dependency`; good `core-with-dev-dependencies-only`, `e2e-declares-the-apps-it-drives`.
- Row 4: the composition-root clause; extra bad fixtures `app-shell-provider-imports-adapter`, `legacy-app-imports-adapter`.
- Row 5: every sub-path qualifier of §2, Storybook's included; extra bad fixtures `ui-imports-ports-context`, `lib-segment-imports-ports-context`, `entity-ui-imports-ports-context`, `storybook-imports-feature-model`; extra good `storybook-imports-feature-ui`.

### Owner decisions on 02b (2026-12-21, T-71)
- The extra types `api-app`, `e2e-app` and `tooling`, and "an unnamed package in `apps/<tool>` is `app`", are accepted.
- `@supertool/port-fakes` follows T-52: test files and `devDependencies` of the layer packages and the legacy app, plus Storybook. The §2 table now says so.
- A surface importing a port as a value stays unreported by 02b; calling a port is row 13 (02c).

## Outcome — 02d (2026-12-21)

Rows 16–25 of §14 are rules of the contour: namespaces `adapter-boundaries` (`process-env`, `web-storage`, `cookies`, `backend-sdk`, `auth-sdk`, `ui-vendors`, `console`) and `next-boundaries` (`allowed-modules`, `use-server-placement`, `server-only-marker`). 40 bad and 19 good fixtures, every one a directory case; the harness shows each bad case failing for its own rule.

### How the rules decide
- **By path.** `rules/support/frontend-location.mjs` classifies a file by its path as laid out in §1: tool app (route file, proxy entry, `next.config.ts`), `app-shell` area, layer slice and segment, ui kit, shared segment package, adapter, legacy package. The rules do not read `package.json`, so they do not depend on the package map of 02b.
- **Scope.** Every tool app under `apps/` and every package under `packages/`. Outside: `apps/api` (ARCH-11), the tooling apps `apps/e2e` and `apps/storybook`, the config packages, `scripts/` and the repo root. That keeps the 3 `localStorage` calls of the e2e theme specs and the `NextIntlClientProvider` of two stories out of the limits.
- **`@supertool/ui` has two homes.** Both `packages/ui` (today) and `packages/shared/ui` (target) count as the ui kit, so moving the package changes no count.
- **One import, one rule.** `next/headers` belongs to `cookies` and `next-themes` to `ui-vendors`; `allowed-modules` skips both.
- **Route files** are the Next.js special files (`page`, `layout`, `error`, `route`, …) under `src/app`, not every file there, so the components that legacy code keeps under `src/app` count as legacy.
- **`allowed-modules` is an allow-list.** A `next/*` or `next-intl/*` module without a row in §6 (`next/script`, `next/og`, …) is allowed only in `lib/src/i18n-navigation`.

### `ui-vendors` and the Base UI migration
`@base-ui/*` and `@radix-ui/*` are one entry, allowed only in `@supertool/ui`. Today every Radix and Base UI import is inside `packages/ui`, so the rule has no limit for them, and it stays correct while DEP-09b and 09c swap Radix for Base UI and after DEP-09d removes Radix. No owner decision was needed.

### Decision T-73
The owner accepted the scope, the wider and narrower readings below and the follow-up on the path helpers as T-73 (2026-12-21, ARCH-02d review).

### Scope additions over the old §14 text
Each is in §14 now: `import { env } from 'node:process'` (`process-env`); `@better-auth/*` (`auth-sdk`); `@hookform/*` next to `react-hook-form` and the `lucide-react` allow-list of T-50 (`ui-vendors`); destructuring and `node:console` (`console`); the generated types (`types.gen`) are not the SDK (`backend-sdk`); tests and `.d.ts` files need no `server-only` marker. New fixtures: `node-process-env-import`, `feature-imports-radix-ui`, `model-imports-lucide`, `shared-ui-imports-base-ui`, `destructured-console`, `route-file-imports-next`, `server-composition-without-marker`, `api-test-without-marker`.

### Limits (205 legacy violations)
| Package | Rule | Limit |
| --- | --- | --- |
| `apps/money-tracker` | `auth-sdk` / `backend-sdk` / `cookies` / `process-env` / `ui-vendors` | 1 / 27 / 27 / 1 / 26 |
| `apps/money-tracker` | `allowed-modules` / `use-server-placement` | 64 / 17 |
| `packages/next-shared` | `backend-sdk` / `console` / `process-env` / `allowed-modules` | 4 / 1 / 1 / 4 |
| `packages/shared` | `backend-sdk` (`openapi-ts.config.ts` imports `@hey-api/openapi-ts`) | 1 |
| `packages/shell` | `ui-vendors` / `allowed-modules` | 7 / 13 |
| `packages/widgets` | `auth-sdk` / `ui-vendors` / `allowed-modules` | 2 / 6 / 3 |

`web-storage` and `server-only-marker` hit nothing today.

### Known gaps
- A local variable named `localStorage` or `console` counts as the global (no scope analysis).
- `vi.mock('next/headers')` and other mocks are not imports and are not checked.
- A raw `fetch` is found only when its URL has a static `/api/` part; a URL built entirely from variables passes.
- The app's `i18n/request.ts` entry imports `next-intl/server`, which §6 does not allow outside route files and `app-shell`; today that is one of the legacy hits. When the request-config factory moves to `app-shell`, the entry no longer imports `next-intl`.

## Outcome — 02c (2026-12-21)

Twelve lint rules in four namespaces (`slice-boundaries`, `surfaces-boundaries`, `state-boundaries`, `strict-context`), each with a plugin entry, `"error"` in `configs/architecture.json`, unit tests and fixtures. `pnpm lint:arch:fixtures` after merging ARCH-11, 02b and 02d: 35 checks, every bad fixture fails for its own rule and every good one passes. Merges last of the four contour PRs.

### How the rules see the code
- `rules/slice-boundaries/layer-path.mjs` is the one map of the layer packages (target paths of §1, plus the legacy `packages/ui` as `@supertool/ui`) and of the segments per sliced layer. A file is classified by its path relative to the working directory; an import by its relative path or by the layer package name. Path aliases are not resolved (layer packages do not use one).
- Helpers shared by the four namespaces stay in `rules/slice-boundaries/` (`layer-path`, `import-source`, `ast-walk`), so no other sub-task's files are touched.
- Most rules hit only target paths that do not exist yet, so they are active with a zero limit. `no-effector`, `segment-store` and `no-direct-create-context` are repo-wide.

### Limits added (T-62), measured with `pnpm lint:arch:summary`
| Package | Rule | Limit | Why |
| --- | --- | --- | --- |
| `apps/money-tracker` | `slice-boundaries/slice-public-api` | 1 | `AppShellSection.tsx` imports `@supertool/widgets/src/auth/auth-client` (two parts after `src/`) |
| `apps/money-tracker` | `strict-context/no-direct-create-context` | 1 | `BulkDeleteContext.ts` (moves to `features/bulk-delete/ui`, §10) |
| `packages/shell` | `strict-context/no-direct-create-context` | 1 | `SidebarProvider.tsx` (moves to `widgets/app-frame/ui`, §10) |
| `packages/ui` | `slice-boundaries/no-barrel-files` | 1 | `molecules/toaster/toast.ts` only re-exports |
| `packages/ui` | `strict-context/no-direct-create-context` | 2 | `AlertDialog.tsx` (`CancelRefContext`) and `DropdownMenu.tsx` (`ClosedByOutsidePressContext`), brought in by DEP-09c: `createStrictContext` exists only from ARCH-04d; they move to it in ARCH-04a |
| `packages/widgets` | `slice-boundaries/no-cross-slice-import` | 12 | the legacy auth forms: `src/components`, `src/auth` and `src/constants` read as three slices that import each other |
| `packages/widgets` | `slice-boundaries/slice-segments` | 17 | the same legacy layout: no segments, banned `components/` and `constants/` |

### Changes to §14
Scopes rewritten to what the rules check, and extra fixtures named: rows 7 (`import-package-root`), 8 (`other-segment-reaches-segment-dir`, `segment-shared-private-dir`), 9 (a file directly under `src/`, banned names also in `app-shell` and `shared/*` (T-72), `*.d.ts` excepted; `file-in-src-root`, `app-shell-with-components-dir`), 10 (`model-imports-ui-through-package`), 11 (the Forbidden column of §3 spelled out; four more bad and one more good fixture), 12 (legacy `packages/ui`; `import-then-export-file`), 13 ("a value import from an `api` segment" instead of "a call of an `api` reader"; four more bad fixtures), 14 (`@effector/*`; `reexport-effector`), 15 (`store-in-legacy-app`), 26 (the factory path `packages/shared/lib/src/strict-context/`; `namespace-create-context`), 27 (the list of reactions).

### Known gaps (not false greens of the fixtures, but limits of the rules)
- `slice-segments` sees only files oxlint lints; a directory with only SCSS or JSON is not checked.
- `no-state-no-transport` finds a port call through the type annotation of the binding; a method pulled out of the port first (`const { list } = backendApi`) is not found.
- `hook-reactions` recognises reactions by name (`useRouter()` results, `redirect`, `toast`, `alert`, `location`); a reaction behind a wrapper of another name is not found.
- `segment-imports` implements the Forbidden column of §3 (and "everything else" for `lib`), not the Allowed column as an exhaustive allow-list.

### Owner decision T-72 (2026-12-21)
1. The banned directory names apply to the `shared/*` layer packages too: `slice-segments` now checks `packages/shared/{ui,lib,config,core}` (fixtures `shared-ui-with-components-dir`, `shared-ui-purpose-dirs`), not the legacy `packages/ui`. ARCH-04a renames `packages/ui/src/components/**` during the move (acceptance item in ARCH-04).
2. `segment-imports` stays a deny-list for `ui`, `api` and `model`; the allow-list question is a follow-up of ARCH-07.
3. ARCH-04a fixes the `toast.ts` barrel during the move (acceptance item in ARCH-04); a limit does not move with a package.

## Outcome — 02e (2026-12-21)

Inventory of the prose conventions in `.claude/rules/*.md`, the root `AGENTS.md` and the nested `AGENTS.md` files that a machine could check (T-85). The prose of every convention that became a rule now names the rule instead of asking for a manual check.

### Now a rule
| Convention (source) | Rule | Where | Legacy |
| --- | --- | --- | --- |
| Component typed as `FC<Props>` (react.md) | `code-conventions/component-fc-type` (row 35); generic components exempt | contour | `apps/storybook` 4 (story demo wrappers), `packages/ui` 1 (`TimePicker`) |
| No enums (typescript.md) | `code-conventions/no-enum` (row 36); no built-in rule bans every enum | contour | 0 |
| Namespace never a string literal (i18n.md) | `code-conventions/translations-namespace` (row 37) | contour | 0 |
| Directories kebab-case (root `AGENTS.md`) | `code-conventions/directory-case` (row 38) | contour | 0 |
| PascalCase only for a component file and its test/story (root `AGENTS.md`) | `code-conventions/pascal-case-file` (row 39) | contour | `apps/money-tracker` 1 (`BulkDeleteContext.ts`) |
| `*.spec.ts` in the API, `*.test.ts(x)` in the frontend (root `AGENTS.md`) | `code-conventions/test-file-suffix` (row 40) | contour | `packages/shared` 2 (`full-name.spec.ts`, `transaction-validation.spec.ts`) |
| Named exports; default only where a framework or tool requires one (javascript.md) | built-in `import/no-default-export`, override for the framework entry files | `configs/base.json` | 0 |
| No type assertions but `as const` in production code (typescript.md) | built-in `typescript/consistent-type-assertions` `assertionStyle: never`, test files off | `configs/base.json` | 2 fixed: `use-category-picker.ts` narrows with `instanceof Node`; `analytics-cache.service.ts` keeps its one cast behind a reasoned disable comment (a string-keyed cache of mixed types) |
| No TODO comments (javascript.md) | built-in `no-warning-comments` | `configs/base.json` | 0 |
| `redirect` / `usePathname` / `useRouter` from next-shared, not `next/navigation` (next-navigation.md) | built-in `no-restricted-imports` | `.oxlintrc.json` of `apps/money-tracker`, `packages/shell`, `packages/widgets` | 0 |

Already enforced before 02e, prose shortened: arrow functions (`func-style`, `react/function-component-definition`), barrel files (`oxc/no-barrel-file`, row 12), `t` as a translator name (`id-length`), file-name case (`unicorn/filename-case`).

Limits added: the four `code-conventions/*` rows of the "Legacy" column (8 violations).

### Stays prose
| Convention | Why |
| --- | --- |
| `on` prefix for callback props, `handle` prefix for handlers (react.md) | `react/jsx-handler-names` also flags forwarding a callback prop (`onClick={onClose}`), which the convention allows: 100 hits, most of them correct code |
| Curly braces for handler bodies (react.md) | "handler" is not decidable from the syntax; `arrow-body-style: always` would hit every arrow |
| Use `packages/ui` primitives, `cn` for class names, RSC first, Web Vitals (react.md) | judgement, not syntax |
| `list` suffix for arrays (javascript.md) | needs type information, which oxlint JS plugins do not have |
| `UPPER_SNAKE_CASE` named constants, constants at the top or in `constants.ts`, function prefixes (javascript.md) | which value is a "named constant" and which prefix fits is intent |
| No comments (javascript.md) | became row 40a of §14 on 2026-12-28 (retro, #397): three exceptions are enough (JSDoc, comments for a tool, fixtures are not linted) |
| No re-exports at all (javascript.md) | barrel files are linted; a single re-export inside a file with own code has no built-in rule and no legacy hit, left to review (DEBT-07 item 14) |
| One source of truth for a value set (typescript.md) | semantic |
| `translate` as the translator name (i18n.md) | several translators per file need distinct names (`translateError`); only `t` is banned, by `id-length` |
| Nested camelCase keys, ICU only, real Ukrainian (i18n.md) | JSON content and language; `pnpm i18n:parity` covers the key sets |
| `NavigationLink` for links with active state (next-navigation.md) | "needs active-state tracking" is intent |
| Styles: modules co-located, tokens only, mobile first, double class for overrides (styles.md) | stylelint's domain, out of the oxlint contour |
| A story for every `packages/ui` component (storybook.md, `apps/storybook/AGENTS.md`) | a component file may hold several parts; a file-to-story map would need a list of exceptions |
| `apps/e2e`: roles and labels as selectors, no `waitForTimeout`, no `/api/*` calls | `apps/e2e` is outside the frontend scope of the contour (T-73); left to review |
| `apps/api`: `enumName` from `OPENAPI_ENUM_NAME`, env only through `env.schema.ts`, no JSDoc on DTOs | the drift spec (`dto-openapi-drift.spec.ts`) covers the contract part; the rest became rows 34a–34c of §14 on 2026-12-25 (DEBT-07 item 15) |
| `apps/money-tracker`: route literals only in `ROUTES`, data in props not client state | not decidable from one file's syntax without many false hits |

## Follow-ups
- **Editor feedback.** The architecture rules are not in the per-package configs, so the editor and `pnpm lint` do not show them. Adding the plugins to `base.json` would load the alpha JS runtime in every lint run, in lint-staged and in the language server; decide after 02b–02d show the cost.
- **Report position.** `contour/no-unsanctioned-disable` reports at the start of the file (see above), so an editor would underline line 1.
- **Undocumented oxlint behaviour the contour relies on:** a report without a span is not suppressible, and the unused-directive diagnostic has an empty code and a message that starts with "Unused". Both are pinned by fixtures and unit tests, so an oxlint upgrade that changes them turns `arch-contour` red instead of passing silently.
- **Double count.** A disable comment for an architecture rule that is not allow-listed and suppresses nothing yields two violations.
- **Stale allow-list entries** (an entry whose file no longer has the comment) are not detected.
- **Root `.mjs` files** are still outside `pnpm lint` (DEP-02 follow-up); the contour run does lint them, and the new `.mjs` code of this card follows the conventions by hand.
- **Path classification is written three times** if 02b, 02c and 02d each keep their own (02d: `rules/support/frontend-location.mjs`). Merge them into one module once all three have landed.
- **Harness runtime grows with the directory cases.** Each directory case starts its own oxlint process. With 139 cases (ARCH-11, 02b, 02d), `pnpm lint:arch:fixtures` takes about 15 s locally, but the vitest case that lints all committed fixtures took 125 s in CI and hit the 120 s test timeout. 02d raised `testTimeout` of `@supertool/lint-config` to 600 s. If it keeps growing, lint the directory cases of one check in a single oxlint run, or share one run across the vitest cases.
- `pnpm lint` does not call `pnpm lint:arch`; CI and the hook run both. Merge them if one command is wanted locally.
- **Import forms `package-boundaries` does not see:** `typeof import('…')` type queries, `import x = require('…')`, `vi.mock('…')` strings and SCSS `@use`. None of them crosses a package today.
- **Exceptions after 02d and ARCH-11 (T-76, 2026-12-21).** `backend-sdk` exempts `@hey-api/*` imports in `openapi-ts.config.*` at a package root (limit of `packages/shared` 1 → removed); `shared-imports` lets API test files import `@supertool/shared` (limit of `apps/api` 92 → 62). Fixtures: `openapi-ts-config-imports-hey-api`, `openapi-ts-config-raw-fetch`, `nested-openapi-ts-config-imports-hey-api`, `api-spec-imports-shared`, `api-spec-imports-ui`.
- **Self-classification by directory.** An unnamed package in `apps/<tool>` becomes `app` (the strictest app type); a new tooling app placed there must be added to the map by name.
