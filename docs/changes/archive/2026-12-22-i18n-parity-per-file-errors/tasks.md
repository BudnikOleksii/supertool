# Tasks

Read `design.md` first. In sections 2 to 4 write the test, see it fail against the current script, then change the script.

## 1. Test harness

- [x] 1.1 `scripts/ops/vitest.config.mjs`: add `'../check-i18n-parity.test.mjs'` to `include`.
- [x] 1.2 `scripts/ops/turbo.json`: new, modelled on `scripts/afk/turbo.json`; the `test` inputs are `$TURBO_DEFAULT$` plus, under `$TURBO_ROOT$/`, `scripts/check-i18n-parity.mjs`, `scripts/check-i18n-parity.test.mjs`, `packages/shell/src/components/theme-switcher/constants.ts` and `packages/shared/src/constants/locales.ts`.
- [x] 1.3 `.oxlintrc.json`: un-ignore `scripts/check-i18n-parity.test.mjs` and add it to both `overrides` entries.
- [x] 1.4 `scripts/check-i18n-parity.test.mjs`: the fixture helper (temporary folder, removed after each test) and two tests that already pass: a complete fixture exits 0; a key missing from `uk` exits 1 and names the file and the key.

## 2. Malformed JSON (behaviour 2)

- [x] 2.1 Test: malformed `uk/home-page.json` plus a missing key in another `uk` file. Exit 1, exactly one line for the malformed file with its path and the parser message, the missing key is reported too, no stack trace. Use a source with line breaks that V8 quotes in the message (for example `{\n  "a": x\n}`), so the one-line rule is tested.
- [x] 2.2 Test: a malformed `en` file is reported once and causes no missing or extra key lines.
- [x] 2.3 Test: a file whose top level is an array is reported as one line, and the other files are still checked.
- [x] 2.4 Script: read every file once and turn read failures into problems (design §3).

## 3. Empty namespace (behaviour 1)

- [x] 3.1 Test: `{}` in `uk` only, and `{}` in `en` only: exit 1, one line that names the empty file and says it is empty, no per-key lines for that file name.
- [x] 3.2 Test: with a third locale folder, `{}` in `en` and `uk` and a key in the third: both empty files are reported.
- [x] 3.3 Test: `{}` in every locale exits 0 (passes before the change; it guards the exception).
- [x] 3.4 Script: the group check of design §3.

## 4. Constants ↔ message keys (behaviour 3)

- [x] 4.1 Test, one case per value of both lists (read the lists with `parseConstantValueList`, do not copy the values): the key removed from every locale gives exit 1 and one line per locale with the constant name, the value and the full key `navigation.<switcher>.<value>`.
- [x] 4.2 Test: `navigation.json` absent from every locale reports every expected key; a malformed `uk/navigation.json` gives only its parse error for `uk`.
- [x] 4.3 Test: the flat layout (`en.json`, `uk.json`) with a switcher key removed from both files is reported.
- [x] 4.4 `scripts/ops/constant-list.mjs` with its test, then the script: read the two lists and add the check (design §1 and §2).
- [x] 4.5 Dropped: the script imports no `.ts` file, so Node prints no warning and needs no flag (design §1).

## 5. CI change detection

- [x] 5.1 `scripts/ops/changed-areas.test.mjs`: a change of `packages/shell/src/components/theme-switcher/constants.ts` or of `packages/shared/src/constants/locales.ts` runs `i18n-parity`.
- [x] 5.2 `scripts/ops/changed-areas.mjs`: add the two paths to the `i18n-parity` patterns.

## 6. API typings

- [x] 6.1 `apps/api/tsconfig.json`: `"types": ["multer", "node"]` (`@types/node` is already a dev dependency of the API). The proof is `pnpm type-check --force`.

## 7. Docs

- [x] 7.1 `docs/ai/knowledge/testing.md`, "What runs where": the ops row also names `scripts/check-i18n-parity.test.mjs`.
- [x] 7.2 `docs/modernization/tasks/DEP-10-ci-optimization.md`: add the two paths to the `i18n-parity` row of the job table.
- [x] 7.3 `docs/modernization/tasks/DEBT-07-tooling-gates-config.md`: the verdicts of items 1, 2 and 5 say done in #135.
- [x] 7.4 The `Knowledge delta:` line of the PR body lists these three files.

## 8. Archive and gates

- [x] 8.1 Run the new test file against `main`'s script (restore it temporarily): the tests of 2.1 to 2.3, 3.1, 3.2 and 4.1 to 4.3 fail. Record the result for the PR body. Behaviour 4 has no failing test: it says that today's green result stays, and 8.3 proves it.
- [x] 8.2 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-i18n-parity-per-file-errors/`; there is no delta to apply.
- [x] 8.3 `pnpm i18n:parity`: green on the real messages, with no Node warning and no change under `messages/**`.
- [x] 8.4 `pnpm turbo run test --filter=@supertool/ops-scripts --force`.
- [x] 8.5 `pnpm lint --force`, `pnpm lint:arch`, `pnpm fmt:check`, `pnpm type-check --force`.
- [x] 8.6 `pnpm stylelint --force`, `pnpm test --force`, `pnpm build --force`.
- [x] 8.7 `pnpm afk:specs check`.
