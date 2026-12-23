---
id: DEP-02
title: oxlint + oxfmt (repo reformat) + stylelint 18
workstream: WS2
status: done
depends_on: [DEP-01]
touches: [.oxlintrc.json, .oxfmtrc.json, packages/lint-config/, packages/stylelint-config/, stylelint.config.js, "**/* (reformat)"]
size: M
human_gate: false
---
## Goal
Bring the lint and format tooling up to date, with JS-plugin support in oxlint ready for ARCH-02.

## Scope
- **oxlint** → newest (1.98+). Confirm that `jsPlugins` works and record the config key and the minimum version in the PR. Read the changelog for rules that changed behaviour or were promoted. Fix the new violations, or record a justified suppression.
- **oxfmt** → newest 0.x. **Reformat the whole repo in a separate commit that contains nothing else.** Add that commit to `.git-blame-ignore-revs`.
- **stylelint** 17 → 18, together with `stylelint-config-standard(-scss)`, `@stylistic/stylelint-plugin` and `stylelint-order`. Port `packages/stylelint-config` to the new versions.
- **lint-staged and husky.** Check they still work with the new CLIs.

## Acceptance criteria
- `pnpm lint`, `pnpm fmt:check` and `pnpm stylelint` are green with `--force`.
- The reformat is one isolated commit, listed in `.git-blame-ignore-revs`.
- The PR states the oxlint version and the `jsPlugins` config shape that ARCH-02 should use.

## Verification
Run the gates above plus `pnpm test`. A formatting change can break snapshot tests.

## Outcome

- **Versions** (newest stable at least 3 days old on 2026-12-20): oxlint 1.98.0, oxfmt 0.83.0, stylelint 18.2.0, stylelint-config-standard 41.1.0, stylelint-config-standard-scss 18.0.0, @stylistic/stylelint-config 6.1.0, stylelint-order 9.0.0, stylelint-scss 7.5.0, stylelint-declaration-block-no-ignored-properties 3.1.0, lint-staged 17.7.0. husky 9.1.7 is already the newest.
- **`jsPlugins` for ARCH-02.** The top-level config key is `jsPlugins`, an array whose entries are either a path or package name (`"./rules/plugin.mjs"`) or `{ "name": "<alias>", "specifier": "<path or package>" }`. Rules are then configured as `"<plugin name or alias>/<rule>"`. The key exists since oxlint 1.19.0 and JS plugins are alpha (not covered by semver) since 1.55.0. A relative specifier in a shared config resolves from that config's directory, also when a package config reaches it through `extends`. Proven on 1.98.0 with a throwaway plugin and `bad`/`good` fixtures (not committed).
- **No reformat commit.** oxfmt 0.83.0 output is byte-identical to 0.54.0 on all 768 formatted files, so there is nothing to reformat and nothing to add to `.git-blame-ignore-revs`. `experimentalSortImports` was renamed to `sortImports` in 0.34.0. The old key still works as an undocumented alias, so renaming it changes no output.
- **New oxlint rules**: `one-var` is configured to `"never"` and `react/function-component-definition` to arrow functions. Both now enforce the existing conventions, and the code has zero violations. `unicorn/prefer-export-from` is off because it asks for re-exports, which the conventions forbid. The other findings are fixed, or suppressed in place with a reason.
- **stylelint 18 port**: `@stylistic` 6 moved SCSS files to `@stylistic/scss/*` rules, so the shared config now sets indentation, string quotes and hex case for `**/*.scss` through its own `overrides`, which take precedence over the preset's.

## Follow-ups

- **ARCH-02 suppression mechanics.** oxlint 1.98.0 has `--suppress-all` and `--prune-suppressions` (writes `oxlint-suppressions.json`, both hidden from `--help`). It has **no `--suppress-rule`**, which the ARCH-02 card and ws3 plan rely on. ARCH-02 has to rework its "descending per-rule limits" step (for example a script over `--suppress-all` output filtered to the measured rules), or wait for an upstream flag.
- **DEP-02-F2: refactor the state-sync effects** that now carry `react/set-state-in-effect` suppressions: `use-delete-category` (reset on target change → keyed remount), `use-category-picker`, `TransactionFilters` search mirror, `use-active-submenu`, and the two next-themes `mounted` guards (→ `useSyncExternalStore`). This is a UI behaviour change, so it needs visual QA, which is why it was left out of this tooling card. Split on 2026-12-22: the three effects of `packages/shell` are pilot backlog story 10, `use-delete-category` and `TransactionFilters` are story 10b, and `use-category-picker` was fixed in ARCH-06 (#174). The `apps/money-tracker` part is done in #187, without the keyed remount named above: both places adjust their state while rendering. The `packages/shell` part is done in #193 (story 10), so DEP-02-F2 is done.
- **Root `**/*.mjs`: `scripts/ops` and the i18n parity script are linted since #104.** The root `.oxlintrc.json` still ignores `**/*.mjs` and then un-ignores `scripts/ops/**/*.mjs` (without `guard-bash.mjs` and its test) and `scripts/check-i18n-parity.mjs` (since #135 also its test) with negated ignore patterns. The Node-scripts override is two `overrides` entries in the same file: for these scripts `import/no-nodejs-modules` and `no-await-in-loop` are off (the poll-sleep-retry loops are sequential on purpose), and for their `*.test.mjs` files `no-magic-numbers` is off. Every other rule of the base config applies, with no inline disable. `scripts/afk/**` and the bash guard stay unlinted until DEBT-10; every other `*.mjs` (the architecture contour scripts, `packages/lint-config`, `.lintstagedrc.mjs`) is still ignored.
- `@stylistic/stylelint-plugin` 6.1.0 arrives transitively (`^6.0.0` from `@stylistic/stylelint-config` 6.1.0) and was a few hours short of 3 days old at install. It is not a direct pin.
