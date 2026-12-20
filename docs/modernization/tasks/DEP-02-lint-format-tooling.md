---
id: DEP-02
title: oxlint + oxfmt (repo reformat) + stylelint 18
workstream: WS2
status: todo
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
