# Tasks

Story: #206

No behaviour change

Files that change: `scripts/check-i18n-parity.mjs`, `scripts/check-i18n-parity.test.mjs`, `docs/modernization/tasks/DEBT-07-tooling-gates-config.md`, `docs/modernization/workstreams/ws4-sdd.md`, this folder. `scripts/ops/constant-list.mjs` already reads the constant and needs no change.

Each test is marked **fails on `main`** or **regression guard** (it passes on `main` too). Write the tests of a section first and see the marked ones fail against the unchanged script. The existing tests stay as they are; the helper `runCopiedParity` may get an optional second parameter for the message files, with `prepareFileMap()` as its default.

## 1. Empty file next to an absent one (B1)

Rule: a readable file `{}` is reported as empty unless every other locale has the same file and it is `{}` too. A malformed file counts neither as absent nor as having keys, as today: it is reported on its own.

The problem line keeps its current text when another locale has keys in the file. When the file is only absent elsewhere, it says `file is empty (another locale has no such file)`.

`en/` decides the directory layout. Without `en/` and `en.json`, the script takes the flat path and prints only `reference locale file en.json is missing`. That line stays, and the files that do exist now get the checks of `checkFileGroup`, in both layouts: malformed, empty, empty section. Nothing else is added in this state: no switcher lines, no lines about other missing locales.

- [x] 1.1 Directory layout, `en/home-page.json` is `{}` and `uk/home-page.json` is absent: both the missing file and the empty file are reported. **Fails on `main`.**
- [x] 1.2 Directory layout, `uk/home-page.json` is `{}` and `en/home-page.json` is absent: both the extra file and the empty file are reported. **Fails on `main`.**
- [x] 1.3 Flat layout, `en.json` is `{}` and `uk.json` is absent: both are reported. **Fails on `main`.**
- [x] 1.4 Flat layout, `uk.json` is `{}` and `en.json` is absent: the missing reference file is still reported, and `uk.json` is reported as empty. **Fails on `main`**: `checkFlatLayout` returns before it reads the other files.
- [x] 1.5 Directory layout, the whole `en/` directory is absent and `uk/home-page.json` is `{}`: `reference locale file en.json is missing` is still reported, and `uk/home-page.json` is reported as empty. **Fails on `main`.**
- [x] 1.6 The whole `en/` directory is absent and `uk/` is complete: exactly one line, the missing reference. **Regression guard.**
- [x] 1.7 `en/home-page.json` is `{}` and `uk/home-page.json` is malformed: only the malformed file is reported. **Regression guard.**
- [x] 1.8 Implement the rule in `checkEmptyFileList`, with the two texts above.
- [x] 1.9 Implement the state without a reference in the early return of `checkFlatLayout`. Keep its line and add the result of `checkFileGroup` for:
  - the flat locale files (`collectFlatLocaleList`);
  - each file name of the locale directories (`collectLocaleDirList` and `collectFileNameList`, which skips an absent directory).

  Do not call `checkLocaleDirLayout` for this state: it reads `en/` with `listJsonFileNameList` without an existence check and would throw. Do not call `checkNamespace` either: it adds switcher lines.

## 2. Empty section (B2)

Rule: for each readable file, every object without keys below the top level is an empty section. It is reported with the file path and the full key path unless every other locale has an empty object at the same key path. An absent file, a `{}` file, an absent key, a section with keys and a value that is not an object all count as "not the same empty section". A malformed file is skipped, as in section 1. The key lines of today stay next to the new line. An array is not a section, so `[]` is never reported (a bare `typeof value === 'object'` check would report it).

- [x] 2.1 `"section": {}` in `en`, the key absent in `uk`, and the other way round (`it.each`): one line with the file and `section`. **Fails on `main`.**
- [x] 2.2 A deeper section, `"outer": { "title": "…", "inner": {} }` in `en` and no `inner` in `uk`: the line names `outer.inner`. **Fails on `main`.**
- [x] 2.3 `"section": {}` in `en` and `"section": { "title": "…" }` in `uk`: the empty section is reported, and so is the extra key `section.title`. **Fails on `main`** for the first line.
- [x] 2.4 `en/home-page.json` holds only `"section": {}` and `uk/home-page.json` is absent: both the missing file and the empty section are reported. **Fails on `main`.**
- [x] 2.5 `en` and `uk` have the same empty section, a third locale `fr` has keys in it: `en` and `uk` are both reported. **Fails on `main`.**
- [x] 2.6 Flat layout, a section that is empty in `en.json` and absent in `uk.json` is reported. **Fails on `main`.**
- [x] 2.7 A section that is empty in every locale passes. **Regression guard.**
- [x] 2.8 `"list": []` in `en` and no `list` in `uk` passes. **Regression guard.**
- [x] 2.9 The whole `en/` directory is absent and `uk/home-page.json` has an empty section: the missing reference and the section are both reported. **Fails on `main`**; 1.9 and 2.10 together cover it.
- [x] 2.10 Implement: collect the empty sections in `readMessageFile` and compare them in `checkFileGroup` over all files of the group, not only over the comparable ones. `flattenKeyList` and the key comparison stay as they are.

## 3. Required locales from the constant (B3, B4)

Run these with `runCopiedParity`, so that the script reads the constant of the fixture.

- [x] 3.1 `LOCALE_CODE` in the fixture has a third entry `Fr: 'fr'` and the messages have no `fr/`: `locale directory fr/ is missing entirely` is reported. Assert that line only; the switcher check adds its own lines for the new locale. **Fails on `main`.**
- [x] 3.2 The same in the flat layout: `locale file fr.json is missing entirely`. **Fails on `main`.**
- [x] 3.3 `uk` is in the constant and its directory is absent: it is reported as missing. **Regression guard.**
- [x] 3.4 `uk/` is absent and the constant is unreadable (`it.each`: its file is missing; it cannot be parsed): exit code 1, a line that names `packages/shared/config/src/i18n/locales.ts`, and `locale directory uk/ is missing entirely`. **Regression guard**: `main` reports both lines today. The existing tests of "unreadable switcher constants" cover the same two cases with complete messages and expect exactly one line; they stay unchanged.
- [x] 3.5 Implement: replace `REQUIRED_LOCALE_LIST`.
  - Constant readable: the required locales are only the value list that `readSwitcher` already reads for `LOCALE_CODE_LIST`, without a second read or a second problem line.
  - Constant unreadable: the required locales fall back to `en` and `uk`, and the problem line of the constant still fails the check. Name the fallback for that state (for example `UNREADABLE_CONSTANT_LOCALE_LIST`) and say in a comment that it is used only then, so that it is not a second source of the list.
  - `en` stays the reference locale and always comes first.

## 4. Docs and archive

- [x] 4.1 DEBT-07, rows 9 and 10: the status becomes `done in #206`.
- [x] 4.2 `ws4-sdd.md`, row 13: add `**Done:** #206.`
- [x] 4.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-i18n-parity-empty-and-locales/`. There is no delta to apply.
- [x] 4.4 PR body notes: the tests seen failing on `main`, a reason for each changed existing test (none expected), and a true `Knowledge delta:` line.

## 5. Gates

Export the placeholder values of the top-level `env:` block of `.github/workflows/ci.yml` as literals first.

- [x] 5.1 `pnpm turbo run test --filter=@supertool/ops-scripts --force`
- [x] 5.2 `pnpm i18n:parity`, with no change to a message file
- [x] 5.3 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm stylelint --force`
- [x] 5.4 `pnpm test --force` (needs Docker), `pnpm build --force`
- [x] 5.5 `pnpm afk:specs check`
