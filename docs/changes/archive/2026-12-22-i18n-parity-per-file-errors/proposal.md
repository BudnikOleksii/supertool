# i18n parity: per-file errors, empty namespaces, constants ↔ message keys; API node typings

## What and why

`pnpm i18n:parity` misses two faults and crashes on a third: an option of the theme or locale switcher without a message key, a namespace file left empty, and malformed JSON. This change makes each of them a reported problem with a non-zero exit, makes CI run the check when the constants change, and lists `node` explicitly in the `types` of the API tsconfig.

No behaviour change

The API and the app behave as before; only repo gates and typings change.

## Source

- Story: [issue #135](https://github.com/BudnikOleksii/supertool/issues/135). Behaviours and acceptance criteria are there.
- Card: [`DEBT-07`](../../../modernization/tasks/DEBT-07-tooling-gates-config.md), items 1, 2 and 5.
- Pilot story 2 in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md), "Pilot backlog".

## Wiring the story implies

The story names the script, its test and the tsconfig. These files change too, because without them the test or the new check would not run:

- `scripts/ops/vitest.config.mjs` and a new `scripts/ops/turbo.json`: `scripts/` is not a package, so `@supertool/ops-scripts` runs the co-located test.
- `.oxlintrc.json`: the new test file is linted like the script it tests.
- `scripts/ops/changed-areas.mjs` and its test: a pull request that only adds a switcher option skips the CI job `i18n-parity` today.
- `scripts/ops/constant-list.mjs` and its test: reads the values of the two constants without importing them (see `design.md`).

## Out of scope

- `messages/**`, the constants themselves and the components that use them.
- `.claude/rules/i18n.md` (a risky path): its sentence about `pnpm i18n:parity` stays true.
- Every option list other than `THEME_OPTION_LIST` and `LOCALE_CODE_LIST`.

## Story candidates

- A nested empty object still passes: `flattenKeyList` (`scripts/check-i18n-parity.mjs:22`) yields no key for `"section": {}`, so a section that is empty in `en` and absent in `uk` is not reported. The story covers only a whole file holding `{}`.
- `REQUIRED_LOCALE_LIST` (`scripts/check-i18n-parity.mjs:7`) repeats the values of `LOCALE_CODE_LIST`. A third locale added only to the constant would not make its message folder required.
