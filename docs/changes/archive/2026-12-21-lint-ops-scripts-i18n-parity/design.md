# Design

The lint policy is fixed in the issue. These are the technical decisions the issue leaves open. Each was tried on 2026-12-21 against this branch with a throwaway config (not committed).

## 1. How the files leave the ignore list

`ignorePatterns` in the root `.oxlintrc.json` keeps `**/*.mjs` and adds negations after it, then re-ignores the guard:

```json
"**/*.mjs",
"!scripts/ops/**/*.mjs",
"!scripts/check-i18n-parity.mjs",
"scripts/ops/guard-bash.mjs",
"scripts/ops/guard-bash.test.mjs"
```

Why not replace `**/*.mjs` with a list of the out-of-scope paths: every `*.mjs` nobody listed (`.lintstagedrc.mjs`, a future root script, the contour files) would become linted by this story, which the issue forbids ("any other root `*.mjs` file" is out). With the negation form, DEBT-10 finishes the job by deleting lines.

Verified: with these patterns `oxlint` lints the 14 scope files with findings plus `scripts/ops/vitest.config.mjs`, and answers "No files found to lint" for `scripts/ops/guard-bash.mjs`, `scripts/check-architecture.mjs`, `.lintstagedrc.mjs` and `scripts/afk/specs.mjs`.

## 2. The override

Two entries in `overrides` of the root `.oxlintrc.json`, which together are the "Node scripts" override of the policy:

```json
"overrides": [
  {
    "files": ["scripts/ops/**/*.mjs", "scripts/check-i18n-parity.mjs"],
    "rules": { "import/no-nodejs-modules": "off" }
  },
  {
    "files": ["scripts/ops/**/*.test.mjs"],
    "rules": { "no-magic-numbers": "off" }
  }
]
```

Implementation note (#104): the first entry also turns off `no-await-in-loop`. The owner amended policy rule 1 of the issue on 2026-12-21 after this design was written, and the issue is the statement of what to build.

Two entries are needed because the two rules have different file sets; nothing else goes into either. No `env`, no `globals`, no third entry. DEBT-10 reuses them by adding its paths to `files`.

Verified: with this override the scope has 147 findings in 14 files (0 of `import/no-nodejs-modules`, 0 of `no-magic-numbers` in tests). The issue's "about 200" was measured before the override.

## 3. Node globals (`no-undef`, 14 findings)

`process`, `URL`, `setTimeout` and `console` are reported as undefined. An `env: { node: true }` would silence them, but that is a further override, so they are fixed in the code, in the way the scripts already do it (named imports from `node:process`, `node:url`):

| Global | Replacement | Same object |
|---|---|---|
| `process.stdout` | `stdout` from the existing `node:process` import | yes |
| `process.on(...)` | `import process from 'node:process'` (default import; a bare named `on` would lose `this`) | yes |
| `new URL(...)` | `URL` from the existing `node:url` import | yes |
| `setTimeout` (`e2e-run.mjs`) | `setTimeout` from `node:timers` | yes: `globalThis.setTimeout === timers.setTimeout` |
| `console.error`, `console.log` (`check-i18n-parity.mjs`) | `stderr.write` / `stdout.write` from `node:process`, with the trailing `\n` | same bytes on the same stream |

The last row also clears the one `no-console` finding.

## 4. Sequential polling loops (`no-await-in-loop`, 4 findings)

Superseded by the amended policy rule 1 of the issue: `no-await-in-loop` is off in the override and both loops stay loops; they are not rewritten as self-calling async functions. The text below is the earlier plan.

`acquireLock` in `machine-lock.mjs` and `waitForFreePorts` in `e2e-run.mjs` poll: each `await` depends on the previous one, so `Promise.all` is not an option. The fix that keeps the behaviour is an inner async function that awaits one step and then calls itself, with the same conditions, the same order of side effects and the same delays. The `machine-lock` tests (fake clock, contenders) cover `acquireLock`; `waitForFreePorts` is not exported, so its rewrite is checked by reading the diff line by line.

If a loop cannot be rewritten this way without changing the order or the number of calls the tests observe, the implementer stops and reports `needs input` (policy rule 3). No `oxlint-disable`.

## 5. Structural rules

- `max-statements` (15): extract named helper functions inside the same file; do not export them, do not move code between files.
- `no-continue` (5, all in `check-i18n-parity.mjs`): invert the condition or filter the list before the loop.
- `unicorn/consistent-function-scoping` (5): move the function to module scope of the same file.
- `unicorn/max-nested-calls` (3): name the intermediate values.
- `prefer-named-capture-group` (8): name the groups and read them from `match.groups`; where a group is not read, make it non-capturing. The matched text must not change.
- `no-magic-numbers` in scripts (87): a named `UPPER_SNAKE_CASE` constant at module scope per meaning; one meaning shared by two files of `scripts/ops` is exported from the file that owns it, not declared twice.
- `unicorn/no-array-sort`: `toSorted()` only where the sorted array was a fresh copy or its mutation was unobserved; otherwise keep the result identical for the caller.
