---
id: DEBT-10
title: Lint scripts/afk and the bash guard
workstream: backlog
status: done
issue: 245
depends_on: []
touches: [scripts/afk/, scripts/ops/guard-bash.mjs, scripts/ops/guard-bash.test.mjs, .oxlintrc.json]
size: M
human_gate: false
---
## Goal
The last unlinted `*.mjs` files of the repo are linted: `scripts/afk/**` and `scripts/ops/guard-bash.mjs` with its test.

## Context
- `.oxlintrc.json` ignores `**/*.mjs` (DEP-02 follow-up) and, since #104, un-ignores `scripts/ops/**/*.mjs` and `scripts/check-i18n-parity.mjs` (since #135 also `scripts/check-i18n-parity.test.mjs`) with negated patterns, then re-ignores `scripts/ops/guard-bash.mjs` and `scripts/ops/guard-bash.test.mjs`. Measured on 2026-12-21 with the ignore removed: 954 findings in 53 files, 555 of them in `scripts/afk`; `guard-bash.mjs` alone carries 126 of the `no-magic-numbers` findings.
- Issue #104 lints `scripts/ops/**` (without the guard) and `scripts/check-i18n-parity.mjs`, and adds the Node-scripts override: the two `overrides` entries of the root `.oxlintrc.json` (`import/no-nodejs-modules` and `no-await-in-loop` off for the scripts; `no-magic-numbers` off only in their `*.test.mjs` files). **This card starts after #104 is merged** and reuses the override by adding its paths to the `files` of both entries: `scripts/afk/**/*.mjs` to the first, `scripts/afk/**/*.test.mjs` to the second. It deletes the two guard re-ignore lines and adds a negated ignore pattern for `scripts/afk/**/*.mjs`. #104 is a GitHub issue, not a card, so it cannot be named in `depends_on`.
- Constants that several ops scripts share are exported from the script that owns them, not declared per file: the process conventions (`EXIT_CODE`, `EMPTY_LENGTH`, `JSON_INDENT`, `NOT_FOUND_INDEX`, `NEXT_INDEX_OFFSET`) from `scripts/ops/changed-areas.mjs`, `MS_PER_SECOND` from `scripts/ops/machine-lock.mjs`.
- Why this is a card for a normal worker and not a team-lead story (owner, 2026-12-21): `scripts/afk/**` is a risky path and is the code that runs the team lead itself, and `guard-bash.mjs` is the guard that decides which commands agents may run. An autonomous agent must not rewrite either without the owner's review.

## Scope
- Remove the remaining `*.mjs` ignores for these paths and fix the findings. Behaviour must not change: the existing unit tests are the proof, so do not weaken or delete a test to make a rule pass.
- `guard-bash.mjs`: every change is mechanical (named constants, statement splits). Any change to what the guard allows, asks or blocks is out of scope.

## Acceptance criteria
- `pnpm lint --force` is green with no `*.mjs` ignore left for these paths, and no new inline disable without a reason.
- `pnpm --filter afk test` and the guard tests pass unchanged.
- The owner reviewed the `guard-bash.mjs` diff.

## Verification
`pnpm lint --force`, `pnpm test --force`.

## Outcome (2026-12-24)
- `.oxlintrc.json` un-ignores `scripts/afk/**/*.mjs`, no longer re-ignores the guard and its test, and both `overrides` entries name the afk paths. 656 findings (the merged work since the count of 2026-12-21 had changed the number) are fixed, with no inline disable.
- `scripts/afk/constants.mjs` holds the constants that only the afk scripts share (`MS_PER_MINUTE`, `ISO_DATE_LENGTH`, index names); the process conventions still come from `scripts/ops/changed-areas.mjs` and `scripts/ops/machine-lock.mjs`.
- **`guard-bash.mjs` needed more than named constants and statement splits.** The rules on function length, complexity and nesting also asked for smaller functions: the lexer closure became module-level functions over one state object, and the `switch` over git subcommands and the `if` chain over programs became lookup maps. What the guard allows, asks and blocks did not change. The guard imports no other script of the repository on purpose: a broken import would end the hook with an exit code that does not block the command.
- Proof that behaviour is the same, besides the tests: the test files of `main`, unchanged, pass against the new scripts (764 afk tests, 149 guard tests). The old and the new guard gave the same verdict, reason, parsed segments and calls on 1,016,212 comparisons (11,174 commands that agents really ran, the strings of the guard tests, and 327,176 generated commands, each from three directories). The old and the new parsers of the afk scripts agreed on every generated text, and 16 read-only runs of the commands against the real repository gave the same output, except the time in one planned claim.
- Test files changed only where a rule asked for it (helpers moved out of `describe`, long blocks split); the names of the tests and the number of `expect` calls are the same as on `main`.
