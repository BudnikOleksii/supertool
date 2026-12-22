# Design

## 1. Reading the constants

The script reads the two `.ts` files as text and takes the values with `parseConstantValueList` (`scripts/ops/constant-list.mjs`).

- **Why not an import.** The first version of this design imported the files. `pnpm lint:arch` rejects that: the repo root is `tooling`, which imports nothing of the stack (`package-boundaries/layer-direction`, T-71). Hiding the import behind a computed `import()` would only evade the rule. TypeScript 7 has no JavaScript parser API, and a parser dependency is too much for two constants.
- **It fails closed.** The reader accepts one shape: `export const X_LIST = Object.values(X);` with `X = { Key: 'value', … } as const;`. Anything else (a spread, a comment, a non-literal value, another way to build the list) is a reported problem with the file and the constant name, and a non-zero exit. A rewrite of the constant therefore breaks the gate visibly and never makes it skip a value.

## 2. Expected keys

Both switchers call `useTranslations` with a sub-namespace of `navigation` and then `translate(<value>)`:

| Constant | Component | Expected key |
|---|---|---|
| `THEME_OPTION_LIST` | `packages/shell/src/components/theme-switcher/ThemeSwitcher.tsx` | `navigation.themeSwitcher.<value>` |
| `LOCALE_CODE_LIST` | `packages/shell/src/components/locale-switcher/LocaleSwitcher.tsx` | `navigation.localeSwitcher.<value>` |

- In the per-namespace layout the key is `themeSwitcher.<value>` inside `<locale>/navigation.json`. In the flat layout the script also supports (`<locale>.json`), it is the full key. The report always prints the full key.
- The check runs for every messages directory the script finds and for every locale it already checks (the folders present plus the required ones). It compares each locale with the constant, not with `en`, so a key missing from all locales is found.
- An absent `navigation.json` counts as every key missing. A malformed one gets only its parse error.

## 3. Reading files once, reporting per file

Each file is read and parsed once, before any comparison, so a broken `en` file is reported once and not once per locale.

- **Unreadable content.** A parse error, or a top level that is not an object (today an uncaught `Error`), becomes one problem line: path and message. Comparisons that need that file are skipped; everything else still runs. V8 quotes the source in some messages, line breaks included, so whitespace in the message is collapsed to keep it on one line.
- **Extra files.** A file absent from `en` is still reported as extra; when it is also malformed, it gets its parse error too.
- **Empty files.** Files of the same name are compared as a group. When at least one parsed file has a key, every file of the group that holds `{}` is reported as empty, once. That line replaces the per-key missing or extra lines of the comparisons that involve the empty file. When all are empty, nothing is reported. In the flat layout the group is the set of locale files.

## 4. Test

`scripts/check-i18n-parity.test.mjs` starts the script as a child process (`process.execPath`) with a temporary fixture folder as its working directory, and asserts on the exit code and the output. The script finds `apps/*/messages` from the working directory and the constants from its own location, so it needs no new exports, and the same test can run against the script of `main`. The base fixture has a complete `navigation.json` in both locales; each test changes one thing.

`@supertool/ops-scripts` collects the file through `'../check-i18n-parity.test.mjs'` in its vitest `include` (checked: vitest resolves it from there). Its turbo `test` task must list the files outside the package as inputs, or turbo replays a stale result; `scripts/afk/turbo.json` is the pattern.
