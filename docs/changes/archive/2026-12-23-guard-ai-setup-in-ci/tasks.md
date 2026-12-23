# Tasks

Story: #213

No behaviour change

Files that change:

- New: `scripts/check-ai-setup.mjs`, `scripts/check-ai-setup.test.mjs`, `scripts/ai-setup-budget.json`.
- Wiring: `package.json`, `.oxlintrc.json`, `scripts/ops/vitest.config.mjs`, `scripts/ops/turbo.json`, `scripts/ops/changed-areas.mjs`, `scripts/ops/changed-areas.test.mjs`, `scripts/ops/ci-ok.test.mjs`, `.github/workflows/ci.yml`, `.github/pull_request_template.md`.
- Problems the check finds on `main`: `skills-lock.json`, `apps/api/AGENTS.md`, `apps/money-tracker/AGENTS.md`, `packages/shared/ui/AGENTS.md`, `docs/ai/knowledge/testing.md`.
- Docs: `AGENTS.md`, `docs/ai/knowledge/skills.md`, `docs/ai/knowledge/testing.md`, the cards AI-05 and DEP-10, `docs/modernization/README.md`, `docs/modernization/workstreams/ws4-sdd.md`, this folder.

## Rules of the check

**Input.** The repository root is the working directory. The file list is `git ls-files --cached --others --exclude-standard` without the files that are deleted on disk; a directory exists when a listed file is below it. Do not test existence with the file system: a git-ignored build output exists locally and not in CI, and macOS ignores case.

**Tests.** Every fixture is a small repository that the test writes into a temporary directory, with `git init` and no commit, as `scripts/check-i18n-parity.test.mjs` writes its fixtures. Do not commit fixture files: an `AGENTS.md` or `SKILL.md` in the repo would count as a real one. The tests run the script as a child process with the fixture as `cwd` and assert on the exit code and the output. One helper prepares the correct repository; each broken fixture changes one thing in it.

**Output.** One line per problem, all of them in one run. Exit code 1 when there is a problem, else 0 and one line with the total and the budget. A missing or malformed input file (`skills-lock.json`, the budget) is a problem line, not a stack trace, and the other checks still run.

**Instruction files** are the ones the story lists. Commands (`.claude/commands/*.md`) count for the budget only.

**What is a reference.** Fenced code blocks are skipped. The line number is the line in the file.

| Form | Candidate | Resolved against |
|---|---|---|
| `@path` import | outside backticks, at the line start or after whitespace, ends in a file extension (so `@supertool/features` is a package name) | the directory of the file |
| markdown link, inline or reference-style (`[a]: path`) | no URL scheme, not only an anchor; `#anchor` is cut off | the directory of the file |
| backticked path from the root | has a `/`, and its first segment is an entry of the repository root | the root |
| backticked path from the package | has a `/`, its first segment is an entry of the directory of the file, and it starts with `src/`, ends in `/` or ends in a file extension | the directory of the file |
| backticked `../` or `./` path | `../` always; `./` when it ends in `/` or in an extension that a file of the repository has (so the import `./types.gen` is not a path) | the directory of the file |
| backticked short path | its first segment is in neither place, and it starts with `src/`, ends in `/` or ends in an extension that a file of the repository has | alive when a real path is equal to it or ends with it |

A backticked path that fits both the root and the package row is alive when either place has it. A trailing `/` and a `:<line>` suffix are cut off before the lookup.

Not a path: a span with whitespace (a command), with `<`, `>`, `*`, `…`, `...`, `{`, `}` or `$` (a placeholder) or `=`, or a span without a file extension and a trailing `/` whose first segment is in neither place (a branch, a package, a lint rule, a short name such as `ui/ExportMenu`). The extension condition of the last row is there because `packages/lint-config` has a directory `contour/` and lint rules such as `contour/config-severity`. `[` and `(` are not placeholders: Next.js route directories have them.

**Exceptions.** A constant in the script, `{ path, reason }` per entry, matched by the exact path in any file. The review of the PR added the rows for `../`, `./` and short paths, and with them the entries for git-ignored and forbidden names; the script has the full list. It started with three entries:

- `apps/api/openapi.json`: git-ignored output of the API build;
- `apps/api/node_modules/.tmp/`: git-ignored directory of a test;
- `docs/product/prds/`: SDD-07 creates it, and the spec writer agent already names it.

## 1. Skeleton and wiring of the tests

- [x] 1.1 Add `../check-ai-setup.test.mjs` to `scripts/ops/vitest.config.mjs`, and the script and its test to the `test` inputs of `scripts/ops/turbo.json`.
- [x] 1.2 `.oxlintrc.json`: un-ignore both files and add them to the overrides, next to the entries of `check-i18n-parity`.
- [x] 1.3 Test: the correct fixture passes with exit code 0. It has a root pair, a nested pair, a rule, a knowledge file, an agent, a command, two skills, a lock and a budget, and at least one live reference of each form in the table. Then the skeleton with the root script `"ai:check": "node scripts/check-ai-setup.mjs"`.

## 2. Size budget (B1)

The total is the bytes (UTF-8) of the root `AGENTS.md` and `CLAUDE.md` plus the `description` values of `.claude/skills/*/SKILL.md`, `.claude/commands/*.md` and `.claude/agents/*.md`. A description is the parsed value: without its quotes, and with the lines of a multi-line value joined by one space. A description with `disable-model-invocation: true` counts too. `scripts/ai-setup-budget.json` is `{ "maxBytes": <number>, "comment": "…" }`.

- [x] 2.1 A total over the budget fails; the message has the total, the budget and the five largest parts with their sizes, largest first.
- [x] 2.2 A total equal to the budget passes.
- [x] 2.3 A longer description of a skill, of a command and of an agent each raises the total (`it.each`). Cover the frontmatter forms in use: plain, single-quoted, and continued on indented lines (`.claude/skills/vercel-composition-patterns/SKILL.md`).
- [x] 2.4 A missing budget file, a malformed one and one without a numeric `maxBytes` each give a problem line.
- [x] 2.5 Implement.

## 3. Dead references (B2)

- [x] 3.1 `it.each` over the four forms of the table: a dead one fails, and the line has the file, the line number and the path.
- [x] 3.2 A dead reference is found in each kind of instruction file (`it.each`: root and nested `AGENTS.md`, `CLAUDE.md`, a rule, a `SKILL.md`, an agent, a knowledge file).
- [x] 3.3 `it.each` over text that is not a path: `packages/<name>/src`, `apps/*/AGENTS.md`, `messages/{en,uk}/home.json`, `docs/…`, `node scripts/missing.mjs`, `@supertool/features`, `@supertool/core/src/app-error/`, `https://example.com/a.md`, `[a](https://example.com/a.md)`, `[a](#section)`, `TOOLS-1/some-branch`, `contour/config-severity` next to a directory `contour/`, and a dead path in a fenced block.
- [x] 3.4 A live path with `[locale]`, with `:12`, with a trailing `/`, and a link with `#anchor` pass.
- [x] 3.5 A path that exists on disk but is git-ignored is dead; a path on the exception list passes.
- [x] 3.6 Implement.

## 4. Pairs, frontmatter, lock (B3 to B5)

- [x] 4.1 Pairs: a nested `AGENTS.md` without `CLAUDE.md` fails; so does a `CLAUDE.md` with anything besides `@AGENTS.md` (whitespace around it is allowed). The root pair is exempt, because the root `CLAUDE.md` has lines of its own.
- [x] 4.2 Frontmatter: a `SKILL.md` without `name`, without `description`, with an empty one, and without frontmatter each fail (`it.each`). A directory in `.claude/skills/` without `SKILL.md` fails.
- [x] 4.3 Lock: a skill directory without an entry fails, and an entry without a directory fails; each line names the skill. A missing or malformed `skills-lock.json` gives a problem line.
- [x] 4.4 Implement.

## 5. All problems in one run (B6)

- [x] 5.1 One fixture that breaks B1 to B5 at the same time, with two dead references in one file: every problem is in the output, and the exit code is 1.

## 6. CI job

The job always runs, like `fmt-check`. A dead reference appears when any file in the repo is moved or deleted, so a path list of the instruction files alone would let a code PR through and turn `main` red.

- [x] 6.1 `changed-areas.test.mjs`: `ai-setup` runs for a docs-only change, a code-only change (`apps/api/src/users/users.service.ts`) and `skills-lock.json`. Update the expected job lists of the existing tests; delete none.
- [x] 6.2 `changed-areas.mjs`: add `AI_SETUP: 'ai-setup'` to `JOB`, and one set of the jobs that always run, used in `prepareUniformDecision` and `getJobReason` instead of the comparison with `FMT_CHECK`.
- [x] 6.3 `ci-ok.test.mjs`: a failed `ai-setup` fails the aggregate, and so does one missing from the needs. `DOCS_ONLY_SWITCHED_OFF_JOB_LIST` no longer holds it. `ci-ok.mjs` needs no change.
- [x] 6.4 `ci.yml`: the output `ai-setup` of `init-env`, the job `ai-setup` (same steps as `i18n-parity`, running `pnpm ai:check`), and `ai-setup` in the `needs` of `ci-ok`.

## 7. What the check reports on `main`

Measured with a prototype of the rules above on `1e2e153`. Run the finished check first and compare. When it reports something else, look at the reference before the rule: do not widen a rule to hide a dead path.

- [x] 7.1 `skills-lock.json` has no entry for `afk-team-lead`: add a `local` one. Add its row to the table of `docs/ai/knowledge/skills.md`.
- [x] 7.2 `apps/api/AGENTS.md:28`: `src/database/schemas/enums` becomes `src/database/schemas/enums.ts`.
- [x] 7.3 `apps/money-tracker/AGENTS.md:24` and `:38`, `docs/ai/knowledge/testing.md:86`: `apps/money-tracker/src/actions/` is gone since ARCH-08. Say where the code is now: reads in the `api/` segment of `packages/features` and `packages/entities`, action factories in the slices, their bindings in `packages/app-shell/src/server-actions/`. Check each claim against the code.
- [x] 7.4 `packages/shared/ui/AGENTS.md:24`: `src/primitives` means the one of `core`; write `packages/shared/core/src/primitives`, and drop "once `@supertool/core` exists (04b)", because it exists.
- [x] 7.5 No dead path inside `.claude/**` needs an edit. `.claude/agents/afk-spec-writer.md:15` names `docs/product/prds/`, which is on the exception list; name it in the PR body.

## 8. Docs

- [x] 8.1 Root `AGENTS.md`: the command `pnpm ai:check` in the list, and the check in the `scripts/` line of the map. Keep both short: they count for the budget.
- [x] 8.2 `docs/ai/knowledge/skills.md`: name `pnpm ai:check` instead of the `diff` one-liner. `docs/ai/knowledge/testing.md`: the new test in the row "Ops script tests", and `pnpm ai:check` in "Before you call it done".
- [x] 8.3 `.github/pull_request_template.md`: the checkbox `AI setup change? (budget updated / reason)`.
- [x] 8.4 DEP-10 card: `ai-setup` in the job table (always), and the "Assumption to keep true" names it as the job that reads docs.
- [x] 8.5 AI-05 card: `status: done` and a short result with #213, the budget, the exceptions and the rule that the budget may only go down. Board row AI-05: `done`. `ws4-sdd.md`, row 11: `**Done:** #213.`
- [x] 8.6 Last, after every edit of the root `AGENTS.md`: set `maxBytes` to the total rounded up to the next 100 (`main` has 17,497 bytes before this story). `comment` says that the number may only go down and that a raise needs a reason in the PR.

## 9. Archive and gates

- [x] 9.1 Move this folder to `docs/changes/archive/<YYYY-MM-DD>-guard-ai-setup-in-ci/`. There is no delta to apply.
- [ ] 9.2 PR body notes: the fixed paths and the exceptions, each by name, and a true `Knowledge delta:` line (nested `AGENTS.md` files and knowledge docs change, so it is not `none`).

Export the placeholder values of the top-level `env:` block of `.github/workflows/ci.yml` as literals first.

- [x] 9.3 `pnpm ai:check`
- [x] 9.4 `pnpm turbo run test --filter=@supertool/ops-scripts --force`
- [x] 9.5 `pnpm lint --force`, `pnpm type-check --force`, `pnpm fmt:check`, `pnpm stylelint --force`
- [x] 9.6 `pnpm test --force` (needs Docker), `pnpm build --force`
- [x] 9.7 `pnpm afk:specs check`
- [x] 9.8 No new dependency: `pnpm-lock.yaml` is unchanged.
