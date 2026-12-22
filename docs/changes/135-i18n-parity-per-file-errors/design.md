# Design

## 1. Reading the constants

The script imports the two lists from their `.ts` files by relative path. Node 26 strips the types natively, and both files have only `import type` imports, so no build step or dependency is needed (checked on this branch with Node 26.15.1). Parsing the source text with a regular expression was rejected: it breaks on a harmless rewrite of the constant.

Node prints a `MODULE_TYPELESS_PACKAGE_JSON` warning for these files, because `packages/shared` and `packages/shell` declare no `"type"`. The `i18n:parity` script in the root `package.json` therefore runs `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/check-i18n-parity.mjs`. Adding `"type": "module"` to the two packages would affect their consumers and is not part of this story.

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
