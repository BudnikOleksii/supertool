# packages/lint-config — lint configs and the architecture contour

Two things live here:

- `configs/{base,library,next,nest}.json`: the ordinary oxlint configs every package extends. `pnpm lint` uses them.
- **The architecture contour**: the rules of `docs/architecture/target-architecture.md` §14 as oxlint JS plugins, their negative fixtures, and the descending limits. It runs in its own oxlint invocation (`pnpm lint:arch`), never through `pnpm lint`.

A rule counts only when its bad fixtures fail (decision T-08). A rule without fixtures fails the harness.

## Commands

```bash
pnpm lint:arch:fixtures      # node scripts/check-fixtures.mjs: every bad fixture fails, every good one passes
pnpm lint:arch               # run the rules over the repo and compare the counts with the limits
pnpm lint:arch --compare-limits HEAD^1   # fail when a limit is higher than in that commit
pnpm lint:arch:summary       # print count / limit per package and rule (add --list for every violation)
pnpm lint:arch:lower-limits  # rewrite the limits downwards to the current counts; never raises, never adds
pnpm --filter @supertool/lint-config test   # unit tests of the rules, the harness and the limits
```

The pre-push hook and the CI job `arch-contour` run the first two and block; on a pull request the job also compares the limits with the base branch.

## Layout

```
plugins/<namespace>.mjs             # one jsPlugins entry per rule namespace
rules/registry.mjs                  # CHECK_LIST: every rule and script check, by id
rules/namespaces.mjs                # the namespaces that count as "architecture rules"
rules/<namespace>/<rule-name>.mjs   # one file per rule, tests next to it
rules/support/                      # helpers of 02d: path classification, import visitors, module allow-lists
rules/code-conventions/             # 02e: prose conventions as rules (rows 35–40a of §14)
configs/architecture.json           # the oxlint config of the contour run: every rule at "error"
architecture-limits.json            # { "<package dir>": { "<rule id>": <count> } }
fixtures/<namespace>/<rule-name>/{bad,good}/<case>   # negative and positive fixtures
fixtures/support/                   # the contour-fixture/marker rule, for fixtures only
contour/                            # the runner, the fixture harness, the limits and config checks
```

## Add a rule

1. Take the row of §14: the id is `<namespace>/<rule-name>`, and the row names the fixtures. If a name or the scope has to change, change §14 in the same PR.
2. Write `rules/<namespace>/<rule-name>.mjs`. It exports one rule object with the ESLint-compatible shape oxlint 1.99.0 accepts: `{ meta, create(context) { return { <NodeType>(node) { context.report({ message, node }) } } } }`. A rule that takes options must declare `meta.schema`, or oxlint refuses the config. Keep the decision in a pure function and unit-test it in `<rule-name>.test.mjs`.
3. Register it in `rules/registry.mjs` (`kind: CHECK_KIND.LINT`). A check that cannot be a lint rule is `CHECK_KIND.SCRIPT` with a `checkFixtureCase({ path })` function that returns the list of problems for one fixture file. A script check that must also run over the repo (because it reads files oxlint does not lint, such as `package.json`) adds `checkRepo({ repoRoot })`, which returns `[{ file, message }]` with `file` relative to the root; `pnpm lint:arch` counts those findings per package against the limits like lint violations. Its fixtures are directory cases (miniature repos), passed to `checkFixtureCase` as the case path.
4. For a new namespace add `plugins/<namespace>.mjs` (two lines, see `plugins/contour.mjs`) and list it under `jsPlugins` in `configs/architecture.json`. The namespace must be in `rules/namespaces.mjs`.
5. Switch the rule on in `configs/architecture.json` with severity `"error"`. Nothing else is accepted there: `contour/config-severity` fails for a lower severity, a missing rule, an override or an own ignore list.
6. Add the fixtures (below) and run `pnpm lint:arch:fixtures`.
7. Run `pnpm lint:arch`. If the rule hits existing code, see "Limits".

## Fixtures

- `bad/<case>` must yield at least one error **of this rule**; `good/<case>` must yield no error of any rule. A case is one file or one directory; its name is the fixture name of §14.
- **A file case** is linted with `fixtures/<namespace>/<rule-name>/` as the working directory, so `context.cwd`-relative paths look like `bad/<case>.ts`.
- **A directory case** is linted with the case directory as the working directory. Build it as a miniature repo (`bad/feature-imports-surface/packages/features/src/…`), so a rule that reads paths relative to `context.cwd` sees the same shape as in the real run, where the working directory is the repo root.
- `options.json` next to `bad/` and `good/` holds the rule's option array for the fixture run.
- The harness lints with the rule under test plus `contour-fixture/marker`, which reports every call of `contourFixtureViolation()`. Use it when a fixture needs "some other architecture violation", for example one that a disable comment suppresses.
- A script check gets `.json` cases; see `fixtures/contour/suppressions-descend/`. A script check with `checkRepo` gets miniature repos; see `fixtures/package-boundaries/declared-dependencies/`.
- Fixtures are ignored by `pnpm lint` and by the contour run, but oxfmt formats them. Check that a formatted fixture still fails.
- One pass over all fixtures starts an oxlint process per lint rule and per directory case, more than 250 in total, as many at once as the machine has cores (`contour/concurrency-limit.mjs`). Only `pnpm lint:arch:fixtures` makes that pass (T-121), so run it after a change to a rule or a fixture: `pnpm test` does not show a broken fixture. A test in `contour/fixture-harness.test.mjs` that changes a fixture copies and runs one check. `contour/fixture-harness-runs.test.mjs` replaces oxlint with a fake, to test how many runs go at once and what a crash leaves behind.

## Limits

`architecture-limits.json` holds the number of violations per package and rule that existing code is allowed to keep. It is empty (`{}`) since ARCH-10: a new entry is only for a new rule that hits code which cannot be fixed in the same PR. `pnpm lint:arch` fails when a count is **above** its limit (or has no limit), and also when it is **below**: lower the limit with `pnpm lint:arch:lower-limits` in the same PR. A limit for an unknown package or rule, or one that is not an integer of 1 or more, fails too.

A limit is added by hand, and only in the PR that introduces the rule: run `pnpm lint:arch:summary`, copy the counts into the file, and list them in the PR. Nothing raises a limit afterwards: on a pull request `arch-contour` compares the file with the base branch and fails on a higher number, and on a new entry of a rule whose fixtures the base already has (`contour/base-limits.mjs`). So a package that moves takes no limit along: fix its violations before the move. A rule for paths that do not exist yet starts with no limit, which means zero.

Known weakness: the counts are not tied to lines, so fixing one violation and adding another in the same package and rule goes unnoticed.

## Package boundaries (rows 1–5)

- **The map** is `rules/package-boundaries/package-map.mjs`: `PACKAGE_TYPE_BY_NAME` (package name → type), `@supertool/adapter-*` → `adapter`, an unnamed package directly in `apps/<tool>` → `app`, and `EDGE_MAP` (type → the types it may import, import only from test files, or only declare). A new workspace package needs a type there, or `unclassified-package` fails. Changing an edge is an architecture change: change §2 first.
- **Who reports what.** `layer-direction` checks package-level edges; `adapter-isolation` owns every edge to or from an adapter; `shared-subpaths` owns every sub-path qualifier (`ui` → `core/src/primitives`, Storybook → `src/<slice>/ui/`, `ports-context`). One import therefore counts against one rule. `layer-direction` skips `apps/api` (row 34 of §14, ARCH-11) and an unclassified importer (`unclassified-package` reports it once).
- **How a file finds its package:** the nearest `package.json` between the file and the working directory. A `@supertool/<name>/…` specifier is typed by name; a relative specifier that resolves into another package counts as an import of that package. Other specifiers are external and ignored here.
- `unclassified-package` and `declared-dependencies` are script checks with `checkRepo`: they read `pnpm-workspace.yaml` (plain directories and `*` segments only; any other glob fails closed) and every manifest, and report at `<package>/package.json`.

## Disable comments

`contour/no-unsanctioned-disable` forbids, in every linted file:

- a disable comment without a rule list (`oxlint-disable`, `eslint-disable`, the `-next-line` and `-line` forms, line or block comment), because it also switches off the architecture rules;
- a disable comment that names an architecture rule, unless `{ rule, file, reason }` is in the rule's `allowList` in `configs/architecture.json`;
- an allow-listed disable comment that suppresses nothing.

Name ordinary rules as before: `// oxlint-disable-next-line no-console -- reason`.

## Rules that classify a file by its path (02d)

`adapter-boundaries/*` and `next-boundaries/*` decide by where a file sits. `rules/support/frontend-location.mjs` turns the path relative to `context.cwd` into a location: tool app (with `routeFile`, `proxyEntry`, `nextConfig`), `app-shell` (with its `src/<area>`), a layer slice and segment, the ui kit (`packages/shared/ui`), a shared segment package, an adapter, or another package (`other`). A file of `apps/api`, `apps/e2e`, `apps/storybook`, a config package, `scripts/` or the repo root has no location, and these rules skip it.

- A module allow-list ("this import only there") is a table for `prepareModuleAllowListRule` in `rules/support/module-allow-list.mjs`: `{ match(source), allowed(location), where }`; the first matching entry decides. Unit-test the table with `getModuleProblem`.
- One import belongs to one rule: `next/headers` to `adapter-boundaries/cookies`, `next-themes` to `adapter-boundaries/ui-vendors`; `next-boundaries/allowed-modules` skips both, so a violation is counted once.
- Every fixture of these rules is a directory case (a miniature repo), because a file case sits at `bad/<case>.ts`, which has no location.

## Slice and segment rules (rows 6–15, 26, 27)

- `rules/slice-boundaries/layer-path.mjs` is the one map of where the layer packages live (`packages/{features,entities,widgets,surfaces,app-shell}`, `packages/shared/{ui,lib,config,core}`) and which segments each sliced layer has. The rules of `surfaces-boundaries`, `state-boundaries` and `strict-context` read it too. A layer package that moves changes this file.
- A path is classified relative to `context.cwd`, so a rule that depends on where a file lives needs directory fixtures (miniature repos).
- An import is classified only when it is relative or starts with a layer package name (`@supertool/features/…`). A path alias (`@/…`, `#…`) is not resolved; layer packages do not use one.
- Imports are read from `import`, `export … from`, `import()` and `require()` with a string literal.
- `segment-imports` is a complete allow-list per segment (T-72). A library that a segment needs for the first time goes into the table of §3 and into the list of the rule in the same PR.
- `slice-segments` sees only the files oxlint lints: a directory that holds only SCSS or JSON is not checked.
- `surfaces-boundaries/no-state-no-transport` finds a port call by the type annotation of the binding (a parameter, a destructured prop, a prop of `FC<Props>` or of a local interface). A port method pulled out first (`const { list } = backendApi; list()`) is not found; review holds that case.

## Code conventions (rows 35–40a, 02e)

- `code-conventions/*` turns prose conventions of `.claude/rules/*.md` and the root `AGENTS.md` into contour rules (T-85). A convention goes here only when no built-in oxlint rule covers it or when it hits existing code and needs a descending limit; a built-in rule without a hit goes into `configs/base.json` (or a package's `.oxlintrc.json` when the convention is scoped to some packages) instead.
- The built-in ones of 02e: `import/no-default-export`, whose override in `base.json` lists the framework entry files that must default-export (Next.js special files, `proxy.ts`, next-intl `request.ts`, stories and `.storybook/*`, `*.config.*`, Playwright global setup); `typescript/consistent-type-assertions` with `assertionStyle: never`, off for test files; `no-warning-comments`; `no-restricted-imports` of `redirect` / `usePathname` / `useRouter` from `next/navigation` in `apps/money-tracker`, `packages/app-shell`, `packages/widgets`, `packages/features` and `packages/surfaces`. A framework file that newly needs a default export is added to that override.
- `directory-case`, `pascal-case-file` and `test-file-suffix` read only the path (`rules/code-conventions/workspace-file.mjs`), report on the `Program` node once per file, and skip files outside `apps/` and `packages/`; their fixtures are directory cases.
- Kept as prose, with the reason, in "Outcome — 02e" of `docs/modernization/tasks/ARCH-02-lint-contour.md`.

## Facts that are not obvious

- oxlint JS plugins are alpha. The API was checked against oxlint 1.99.0; an oxlint upgrade must keep `pnpm lint:arch:fixtures` green.
- A disable comment suppresses a JS-plugin report like any other. Only a report without a span (`loc` at line 1, column 0, zero length) survives, also under `/* oxlint-disable */`. `contour/no-unsanctioned-disable` reports that way and puts the real line into the message. Ordinary rules report on the node, so that an allow-listed disable comment works.
- `ignorePatterns` of a config apply relative to the config's directory, so the ignore list of the contour run is `IGNORE_PATTERN_LIST` in `contour/architecture-check.mjs`, passed as `--ignore-pattern`.
- The run fails closed: a diagnostic that is not of an architecture rule (a parse error, for example), zero linted files, or output that is not JSON is a failure.
- The architecture rules are not in the per-package configs, so the editor does not show them. Run `pnpm lint:arch`.
- The import rules of `api-boundaries/*` resolve a relative specifier syntactically against the file's path relative to `context.cwd` (the repo root in the real run, the case directory in a fixture), and drop the extension. They do not follow tsconfig `paths` or package `exports`. They see static imports, re-exports, `import('…')` and `require('…')` with a string literal; they do not see a type query `import('…').T`.
- `api-boundaries/money-string` takes a `countPropertyList` of `{ file, property, reason }` in `configs/architecture.json`: a count whose name looks like money (`PaginationMetaDto.total`). It is the only exception list besides the `allowList` of `contour/no-unsanctioned-disable`.
