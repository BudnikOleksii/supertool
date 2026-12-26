# Tasks

Story: #316

No behaviour change

Files that change: `scripts/check-i18n-parity.mjs`, `scripts/check-i18n-parity.test.mjs`, `scripts/check-ai-setup.mjs`, `scripts/check-ai-setup.test.mjs`, this folder. Nothing under `.claude/`, no `AGENTS.md`, no message file, not `ci.yml`, not the budget.

Each test is marked **fails on `main`** or **regression guard** (it passes on `main` too). Write the tests of a section first and see the marked ones fail against the unchanged script.

## Proof of each behaviour

| Behaviour | Test file | Steps |
|---|---|---|
| B1 | `scripts/check-i18n-parity.test.mjs` | 1.1 to 1.5 |
| B2 | `scripts/check-i18n-parity.test.mjs` | 1.6 |
| B3 | `scripts/check-i18n-parity.test.mjs` | 1.7, 1.8 and the unchanged tests of `empty sections` |
| B4 | `scripts/check-ai-setup.test.mjs` | 2.1 |
| B5 | `scripts/check-ai-setup.test.mjs` | 2.2, 2.3 |
| B6 | `scripts/check-ai-setup.test.mjs` | 2.4 |
| B7 | `scripts/check-ai-setup.test.mjs` | 3.2, 3.3 |
| B8 | `scripts/check-ai-setup.test.mjs` | 3.4 |
| B9 | `scripts/check-ai-setup.test.mjs` | 3.5 |

All of them run in the CI job `test`.

## 1. Empty array in a message file (B1, B2, B3)

Rule: an empty array below the top level is reported with the file and the full key path, unless every other locale has an empty array at the same key path. It is the rule of the empty section, with arrays compared only with arrays: an absent file, a `{}` file, an absent key, a filled array, an empty object and a scalar all count as "not the same empty array". A malformed file is skipped. The key lines and section lines of today stay next to the new line.

The line is `<file>: array "<key>" is empty (another locale does not have the same empty array)`.

- [ ] 1.1 `"steps": []` in one locale and no `steps` in the other, for `en` and for `uk` (`it.each`): exactly one line, with the file that has the array and the key. **Fails on `main`.** It replaces the test `does not treat an empty array as a section`, which asserts the opposite of B1; the PR body gives that reason.
- [ ] 1.2 `"steps": []` in `en` and `"steps": ["One"]` in `uk`: the new line for `en`, and the extra key `steps.0` for `uk` as today. **Fails on `main`** for the first line only: the check itself already exits with 1 there.
- [ ] 1.3 A nested array, `"outer": { "title": "…", "steps": [] }` in `en` and no `steps` in `uk`: the line names `outer.steps`. **Fails on `main`.**
- [ ] 1.4 `"steps": []` in `en` and `"steps": {}` in `uk`: the array line for `en`, and the section line for `uk` as today. **Fails on `main`** for the first line.
- [ ] 1.5 Flat layout, `[]` in `en.json` and no key in `uk.json`: reported. **Fails on `main`.**
- [ ] 1.6 The same empty array in every locale passes. **Regression guard.**
- [ ] 1.7 The same filled array in every locale passes. **Regression guard.**
- [ ] 1.8 `["One", "Two"]` in `en` and `["One"]` in `uk`: exactly one line, the missing key `steps.1`. **Regression guard.**
- [ ] 1.9 Implement: collect the empty arrays next to the empty sections in `readMessageFile`, and compare them in `checkFileGroup` over the same files as the sections. Share the walk and the comparison between the two kinds instead of copying them. `flattenKeyList` and the texts of today do not change.

## 2. Dead paths in commands and in all files of a skill (B4, B5, B6)

- [ ] 2.1 Add rows to the existing `reads %s` table: `COMMAND_PATH`, a companion file next to `SKILL.md` (`.claude/skills/alpha/notes.md`) and one in a subdirectory (`.claude/skills/alpha/rules/deep.md`). Add the two companion files to `prepareFileMap`. Each row reports the file, the line and the path. **Fails on `main`.**
- [ ] 2.2 Placeholder rows in the `does not take %s for a path` table: a directory (`packages/demo/src/__slice__/index.ts`), a part of a file name (`packages/demo/src/create-__action__-action.ts`), a capital letter (`packages/demo/src/__Component__.tsx`), and a link target. **Fails on `main`**, because that table reads a nested `AGENTS.md`.
- [ ] 2.3 Underscores that are no placeholder stay a path: `packages/demo/src/_gone.ts` and `packages/demo/src/gone__name.ts` are reported as dead. **Regression guard.**
- [ ] 2.4 Exceptions: in a companion file, `.afk/gates/` passes, and a dead path on the next line is still reported, so the exception covers the path and not the file. **Fails on `main`** (the file is not read there).
- [ ] 2.5 Implement in `scripts/check-ai-setup.mjs`:
  - `INSTRUCTION_FILE_PATTERN_LIST` gets `.claude/commands/*.md` and every `.md` at any depth of a skill directory; the second one replaces `SKILL_FILE_PATTERN` in that list. `DESCRIPTION_FILE_PATTERN_LIST` does not change, so the size budget stays the same.
  - A placeholder is a word between two pairs of underscores: `__`, a letter, then letters, digits or hyphens, `__`. It belongs to the "not a path" rule, for imports, links and backticked paths alike. No tracked path has `__` in its name today.
  - `EXCEPTION_LIST` gets two entries with a reason: `.afk/gates/` (git-ignored logs of `pnpm gates`) and `.claude/skills/vercel-composition-patterns/rules/area-description.md` (example file name in the README of a third-party skill, which is vendored byte for byte). The second is the resolved path: the README writes `rules/area-description.md`, and the list matches the resolved candidate.
- [ ] 2.6 `pnpm ai:check` is green on the repository. A trial run with the wider list found the 13 places of the story: 11 placeholders in `feature-slice/templates.md` and the two exceptions. If another place shows up, it gets an exception with a reason, not an edit under `.claude/`.

## 3. CI tags (B7, B8, B9)

Rules:

- **Tags.** `[ci: <name>]` in the root `AGENTS.md` and in every nested one, inside or outside backticks, several on one line included. Fenced code blocks are skipped, as for paths. Other instruction files are not read for tags.
- **Placeholder.** Only the exact text `[ci: <job>]` is skipped. Any other name that is no job is a problem, `<name>` and an empty name included.
- **Jobs.** The keys at two spaces of indentation under the top-level `jobs:` of `.github/workflows/ci.yml`, up to the next top-level key. Comments and blank lines, also at the start of a line, do not end the section. Keys of `env`, `on` or a job's own content are no jobs. Read them line by line: the CI job `ai-setup` installs no dependencies, so the script has no YAML parser.
- **Problem line.** `<file>:<line>: no job <name> in .github/workflows/ci.yml`.
- **Unreadable jobs.** The file is missing or cannot be read, has no `jobs:`, or has no job under it: exactly one problem line that starts with `.github/workflows/ci.yml: ` and gives the reason, also when no file has a tag. The tags are then not compared, and the other checks still run.

- [ ] 3.1 Add a small `.github/workflows/ci.yml` to `prepareFileMap`: a top-level `env:` with a key, `jobs:` with two jobs, a column-0 comment and a blank line between them, and a top-level key after `jobs:`. The existing tests stay green.
- [ ] 3.2 A tag with an unknown name in the root `AGENTS.md` and in a nested one (`it.each`): reported with the file, the line and the name. **Fails on `main`.**
- [ ] 3.3 More tag tests:
  - Two tags on one line, one live and one dead: only the dead one is reported. **Fails on `main`.**
  - A tag that names an `env` key, a key inside a job (`steps`) or the top-level key after `jobs:` is reported. **Fails on `main`.**
  - Tags that name the first job and the job after the comment pass. **Regression guard.**
- [ ] 3.4 `[ci: <job>]` passes, and `[ci: <name>]` is reported. The first is a **regression guard**, the second **fails on `main`**.
- [ ] 3.5 Unreadable jobs (`it.each`): no file, a file without `jobs:`, `jobs:` with nothing under it. Each gives exactly one line, although the fixture has a tag. One more test: a dead path in the same run is still reported. **Fails on `main`.**
- [ ] 3.6 Implement the check and add it to `problemList`.
- [ ] 3.7 `pnpm ai:check` is green on the repository without a change of a tag. The tags of today are `arch-contour`, `client-drift`, `i18n-parity` and the placeholder.

## 4. Gates and archive

- [ ] 4.1 `pnpm turbo run test --filter=@supertool/ops-scripts --force`
- [ ] 4.2 `git diff --stat origin/main` shows only the files named at the top.
- [ ] 4.3 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-checks-notice-what-they-miss/`. There is no delta to apply.
- [ ] 4.4 Notes for the PR body: the tests seen failing on `main`, the replaced test of 1.1 with its reason, the two new exceptions with their reasons, and a true `Knowledge delta:` line.
- [ ] 4.5 `pnpm gates` is green in the last commit of the branch.
