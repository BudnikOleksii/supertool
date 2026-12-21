# Tasks

This is a refactoring under existing tests, so "test first" here means: the tests of a file are green before its edit and green, with no assertion changed, after it. Read `design.md` first. Edit only the files named below.

Baseline on this branch (2026-12-21): `pnpm --filter @supertool/ops-scripts test` runs 240 tests in 7 files; the scope has 147 lint findings in 14 files once the override is in.

## 1. Baseline

- [x] 1.1 Run `pnpm --filter @supertool/ops-scripts test --force` and write down the number of tests (expected 240).
- [x] 1.2 Record the behaviour of the untested script: save the stdout, stderr and exit code of `pnpm i18n:parity` on the clean tree; then delete one key from a `messages/uk/*.json` file, save the three again (exit code 1 expected) and restore the file with `git checkout`. Keep both captures outside the repo.

## 2. Config

- [x] 2.1 `.oxlintrc.json`: add the negated ignore patterns and the two guard re-ignores after `**/*.mjs` (design §1).
- [x] 2.2 `.oxlintrc.json`: add the two `overrides` entries (design §2).
- [x] 2.3 Check the scope: `pnpm oxlint scripts/ops/guard-bash.mjs scripts/ops/guard-bash.test.mjs scripts/check-architecture.mjs scripts/check-fixtures.mjs .lintstagedrc.mjs scripts/afk` reports no file linted; `pnpm oxlint scripts/ops scripts/check-i18n-parity.mjs` reports findings only in scope files, none of `import/no-nodejs-modules`, and none of `no-magic-numbers` in a `*.test.mjs`.

## 3. Fix the findings, one file per step

After every step: `pnpm oxlint <file>` is clean for that file and `pnpm --filter @supertool/ops-scripts test` is green. Commit per file or per small group.

- [x] 3.1 `scripts/ops/ci-ok.mjs` (8: magic numbers, one useless assignment) and `scripts/ops/ci-ok.test.mjs` (2: nested calls).
- [x] 3.2 `scripts/ops/changed-areas.mjs` (12: magic numbers, `max-statements`, `prefer-set-has`) and `scripts/ops/changed-areas.test.mjs` (1: `max-statements`).
- [x] 3.3 `scripts/ops/check-pinned-versions.mjs` (18: magic numbers, named capture groups, one useless assignment).
- [x] 3.4 `scripts/ops/docker-clean-selection.mjs` (5: `max-statements`, magic numbers, `no-array-sort`) and `scripts/ops/docker-clean-selection.test.mjs` (1: `max-statements`).
- [x] 3.5 `scripts/ops/docker-clean.mjs` (24: magic numbers, `URL`, function scoping, nested calls, one capture group, `max-statements`). It has no test file: after the edit run `pnpm docker:clean --dry-run` and compare its output with the same command on the commit before.
- [x] 3.6 `scripts/ops/pre-push.mjs` (10: magic numbers, `URL`, `max-statements`) and `scripts/ops/pre-push.test.mjs` (3: function scoping).
- [x] 3.7 `scripts/ops/machine-lock.mjs` (22: magic numbers, `process`, `max-statements`, the polling loop of design §4) and `scripts/ops/machine-lock.test.mjs` (3: `URL`, relative URL style, function scoping). The child-process source inside the test's template string is not linted; leave it.
- [x] 3.8 `scripts/ops/e2e-run.mjs` (24: magic numbers, `process`, `URL`, `setTimeout`, `max-statements`, the polling loop of design §4). It has no test file and must not be run as a step (it is the e2e runner): the pre-push hook exercises it on `git push`. Re-read the diff against design §3 and §4 before committing.
- [x] 3.9 `scripts/check-i18n-parity.mjs` (14: `continue`, `console`, `max-statements`, magic numbers). Repeat both captures of 1.2 and compare them byte for byte with the baseline.
- [x] 3.10 `scripts/ops/vitest.config.mjs` is linted and already clean: confirm, do not edit.

## 4. Guard rails

- [x] 4.1 `git diff main --stat` lists only `.oxlintrc.json`, the files of section 3, the two docs of section 5 and this change folder. `scripts/ops/guard-bash.mjs` and its test are untouched.
- [x] 4.2 `git diff main -- scripts .oxlintrc.json | grep -n 'oxlint-disable'` finds nothing, and `.oxlintrc.json` has exactly the two `overrides` entries of design §2.
- [x] 4.3 `git diff main -- 'scripts/ops/*.test.mjs'` removes, skips or loosens no `it`, `describe` or `expect`; the list of `export`ed names and their parameters is the same as on `main` in every scope file (new exports are allowed only for a constant shared by two files, design §5).
- [x] 4.4 (not needed: every finding was fixed without a behaviour change) A finding that cannot be fixed without changing what a script does: stop, change nothing more, report `needs input` with the file, line and rule.

## 5. Docs

- [x] 5.1 `docs/modernization/tasks/DEP-02-lint-format-tooling.md`: rewrite the follow-up line "Root `**/*.mjs` is still unlinted" to say that `scripts/ops` (without `guard-bash.mjs` and its test) and `scripts/check-i18n-parity.mjs` are linted since #104, name the override and its two rules, and say that `scripts/afk` and the guard are left to DEBT-10.
- [x] 5.2 `docs/modernization/tasks/DEBT-10-lint-afk-and-guard-scripts.md`, Context: name the override it reuses (the two `overrides` entries of the root `.oxlintrc.json`, to which the card adds its paths) and the negated ignore patterns it deletes; replace "the first story of the team-lead pilot" by the issue number.
- [x] 5.3 Note for the PR body: `Knowledge delta:` lists these two files and `.oxlintrc.json`.

## 6. Archive and gates

- [x] 6.1 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-lint-ops-scripts-i18n-parity/` (spec §9.3; there is no delta to apply).
- [x] 6.2 `pnpm lint --force`: green, zero errors and zero warnings in the scope files.
- [x] 6.3 `pnpm --filter @supertool/ops-scripts test --force`: green, at least the number of tests of 1.1.
- [x] 6.4 `pnpm lint:arch`, `pnpm type-check --force`, `pnpm fmt:check`.
- [x] 6.5 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`, `pnpm i18n:parity`.
- [x] 6.6 `pnpm afk:specs check`.
