# Lint scripts/ops and the i18n parity script

## What and why

The root `.oxlintrc.json` ignores `**/*.mjs`, so the repo-operations scripts and the i18n parity script are checked by nobody. This change brings `scripts/ops/**` (without the bash guard) and `scripts/check-i18n-parity.mjs` under `pnpm lint` and fixes their findings in the code.

No behaviour change

## Source

- Story: [issue #104](https://github.com/BudnikOleksii/supertool/issues/104). Scope, the fixed lint policy and the acceptance criteria are there and are not restated here.
- Origin: the DEP-02 follow-up "Root `**/*.mjs` is still unlinted" in [`docs/modernization/tasks/DEP-02-lint-format-tooling.md`](../../modernization/tasks/DEP-02-lint-format-tooling.md).
- Pilot story 1 in [`docs/modernization/workstreams/ws4-sdd.md`](../../modernization/workstreams/ws4-sdd.md), "Pilot backlog" (T-63).
- The card that continues this work: [`DEBT-10`](../../modernization/tasks/DEBT-10-lint-afk-and-guard-scripts.md).

## Out of scope

- `scripts/ops/guard-bash.mjs` and `scripts/ops/guard-bash.test.mjs`: not linted and not edited (DEBT-10).
- `scripts/afk/**`, `scripts/check-architecture.mjs`, `scripts/check-fixtures.mjs`, `packages/lint-config/**`, `.lintstagedrc.mjs` and every other `*.mjs` file: still ignored, not edited.
- Any change to what a script does, to an exported signature, or to a test's assertions.
- New tests for `scripts/check-i18n-parity.mjs`: the script has none today and the next pilot story reworks it; here its unchanged behaviour is shown by comparing its output before and after (see `tasks.md`).
