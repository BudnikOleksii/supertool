---
id: DEBT-07
title: Carried-over debt — tooling, gates and runtime config
workstream: backlog
status: issue
issue: 243
depends_on: []
touches: [scripts/, apps/api/tsconfig.json, apps/api/package.json, apps/money-tracker/src/i18n/, docker/, packages/lint-config/, AGENTS.md, .claude/skills/afk-*, .claude/agents/, .claude/settings.json (owner only)]
size: S
human_gate: false
---
## Goal
Close the small gaps in repo gates and build/runtime configuration. Most rows belong inside a card of another workstream; this card makes sure they are not forgotten there.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
Triage is done (2026-12-21): the verdicts are in the tables below. `human_gate` is off; work follows the verdicts.

## Triage (2026-12-21)
Triage rules (owner, 2026-12-21; decisions T-66, T-67 and T-68 in [decisions.md](../decisions.md)): frontend debt is not fixed on its own, it travels with the slice or wave that moves its code and becomes an acceptance item there; an item already fixed on `main` is closed with its evidence; code work happens only in separate stories or cards, never on a whole DEBT card at once. Every item was re-verified against `main` at `5c0a3a7` on 2026-12-21.
- Items 1, 2 and 5 are one story of the team-lead pilot. It touches `scripts/check-i18n-parity.mjs`, as does the first pilot story (lint of the ops scripts), so it is `Blocked by` that story.
- Item 6, checked on 2026-12-21 in the oxlint docs (`oxc.rs/docs/guide/usage/linter/type-aware`): type-aware linting is a documented option (`--type-aware`, or `options.typeAware` in the root config) and needs the extra package `oxlint-tsgolint`. The page read does not say whether the mode is stable. It means a new dev dependency, so the trigger is the owner's approval of it, not a version number.

## Items
| # | Item | Origin | Where | Natural home | Verdict |
|---|---|---|---|---|---|
| 1 | No gate links the theme/locale switcher constants (`THEME_OPTION_LIST`, `LOCALE_CODE_LIST`) to their message keys; a new option without a key fails only at runtime. Add a constants ↔ messages check to the parity script. | 1-8 | `scripts/check-i18n-parity.mjs`, `packages/shell/` | AI-05 or standalone | done in #135 |
| 2 | The i18n parity script is brittle: an empty `{}` namespace flattens to no key, and malformed JSON throws a raw `SyntaxError` instead of a per-file report. | 1-4 | `scripts/check-i18n-parity.mjs` | standalone | done in #135 |
| 3 | `i18n/request.ts` dynamic-imports the locale messages with no fallback; a third locale without message files throws at runtime before the parity gate runs. | 1-4 | `apps/money-tracker/src/i18n/request.ts` | when a third locale is added | closed: already handled — `apps/money-tracker/src/i18n/utils/get-messages-by-locale.ts` falls back to the default locale per namespace; the item was inaccurate |
| 4 | `db:migrate` calls drizzle-kit through its internal `./node_modules/drizzle-kit/bin.cjs` path (needed for `--env-file-if-exists`). Re-check on every drizzle-kit upgrade. | 1-2 | `apps/api/package.json` | DEP-06 | closed (trigger: a drizzle-kit upgrade breaks the path; `db:migrate` then fails loudly) |
| 5 | `apps/api/tsconfig.json` has `"types": ["multer"]`, which disables auto-inclusion of other `@types`; node typings arrive only transitively. Consider `["multer", "node"]`. | 5-1 | `apps/api/tsconfig.json` | DEP-03 | done in #135 |
| 6 | Type-aware oxlint rules (`no-floating-promises`, `no-misused-promises`) were dropped because type-aware mode needed the experimental `oxlint-tsgolint`. Revisit when oxlint type-aware mode is stable. | 1-1 | `packages/lint-config/configs/base.json` | DEP-02 | closed (trigger: the owner approves the `oxlint-tsgolint` dev dependency; see Triage) |
| 7 | ~~The vendored `ui-ux-pro-max` skill tells agents to run `sudo apt update && sudo apt install python3`.~~ Closed by AI-08 (2026-12-20): the skill was removed. | 1-1 | — | AI-08 | closed by AI-08 |
| 8 | `outputFileTracingRoot` in `next.config.ts` and the hard-coded `CMD` + standalone COPY layout in `web.Dockerfile` are coupled with no shared constant or build-time assertion. | 1-7 | `apps/money-tracker/next.config.ts`, `docker/web.Dockerfile` | standalone | closed: breaks only when the app layout changes, and ARCH-09 changes it on purpose. Re-checked by 09d (#235): the app stays at `apps/money-tracker`, so the root and the paths still agree; the image was built, and its `server.js` answered with a page and its styles |

## Items from PR reviews (2026-12-22)
Non-blocking review findings, checked against `main` at `38fd237` on 2026-12-22. Items 9 and 10 are story candidates (who files them: T-99).

| # | Item | Origin | Where | Status |
|---|---|---|---|---|
| 9 | A nested empty section passes the parity check: `flattenKeyList` yields no key for `"section": {}`, so a section that is empty in `en` and absent in `uk` is not reported. Only a whole empty file is caught. | #137 (story #135) | `scripts/check-i18n-parity.mjs` | done in #206 |
| 10 | `REQUIRED_LOCALE_LIST` repeats the values of `LOCALE_CODE_LIST`. A third locale added only to the constant would not make its message directory required. The script already reads `LOCALE_CODE_LIST` for the switcher check. | #137 (story #135) | `scripts/check-i18n-parity.mjs` | done in #206 |
| 11 | Two conventions rest on oxlint defaults that no test pins: `no-warning-comments` (its default term list) and `func-style` (its default style, switched on by the `style` category). An oxlint bump that changes a default would pass unnoticed. Set the options explicitly. | #129 | `packages/lint-config/configs/base.json` | done (2026-12-25): both rules have explicit options, and `contour/base-config.test.mjs` runs them |
| 12 | `code-conventions/component-fc-type` sees only a bare function: `const Button = memo((props: ButtonProps) => …)` and `forwardRef(…)` are not reported. No such component exists today. Look at the first argument of both calls, or name the gap in §14 row 35 of the target architecture. | #129 | `packages/lint-config/rules/code-conventions/component-fc-type.mjs` | done (2026-12-25): the rule reads the first argument of both calls, also when one wraps the other |
| 13 | `code-conventions/directory-case` rejects Next.js private folders (`_components`) and intercepting routes (`(.)photo`) under `src/app`. None exists today. | #129 | `packages/lint-config/rules/code-conventions/directory-case.mjs` | waits (trigger: the first route that needs one; that PR decides) |
| 14 | A single re-export inside a file with its own code has no rule and is left to review (ARCH-02, "Stays prose"). | #129 | `packages/lint-config/` | waits (trigger: a review finds the first one; then write the rule) |
| 15 | Three `apps/api` conventions have no rule (ARCH-02, "Stays prose"): `enumName` comes from `OPENAPI_ENUM_NAME`, the environment is read only through `env.schema.ts`, no JSDoc on DTOs. | #129 | `packages/lint-config/rules/api-boundaries/` | done (2026-12-25): the syntax alone decides all three, so each one is a rule (`openapi-enum-name`, `process-env`, `no-dto-jsdoc`; §14 rows 34a–34c). The first one found one literal, in `error-response.dto.ts` |
| 16 | `pnpm test` needs the Chromium headless shell for the story tests and fails on a fresh clone without it. `apps/storybook/AGENTS.md` says so; the `pnpm test` line of the root `AGENTS.md` names only Docker. | #128 | `AGENTS.md`, "Commands" | done (2026-12-25): the comment on that line names both |
| 17 | **Owner action.** The bash guard denies a command that names the push stamp (T-83), but the Edit and Write tools do not pass through it, and `permissions.deny` of `.claude/settings.json` has no rule for the stamp file. `blockWritesOutsideWorkingDirectories` already refuses the write in a linked worktree, whose stamp lies outside the working directory. The gap is a session in the main checkout, where `.git/` is inside it: only the written rule stops an agent there. Agents cannot edit this file, so the owner adds an `Edit(…)` deny for the file name of T-83, or accepts the written rule. | #127 | `.claude/settings.json` | done: the owner added the `Edit(…)` deny rule for that file name to `permissions.deny` (2026-12-22); a write to a file with that name from a session in the main checkout was then denied |
| 18 | The `commit-msg` hook runs `commitlint --edit` without the file name that git passes, so it reads `COMMIT_EDITMSG`. A clean `git merge` writes its message to `MERGE_MSG` only: in a new worktree the hook fails with "No commit message file found", and in an older one it checks the message of the commit before. | trial merges of ARCH-08 (2026-12-23) | `.husky/commit-msg`, `package.json` | done (2026-12-25): the hook passes `"$1"` to commitlint; `scripts/ops/commit-msg-hook.test.mjs` runs the hook with a message file |
| 19 | Nothing but the reviewer sees a raised number in `architecture-limits.json`: `pnpm lint:arch` compares the counts with the file of the same commit. | #202 | `packages/lint-config/architecture-limits.json` | done (2026-12-23): `pnpm lint:arch --compare-limits HEAD^1` runs in the CI job `arch-contour` on every pull request that needs the job. It blocks none of the 20 earlier commits that changed the file |
| 20 | A pull request could weaken a script of the root `package.json` that CI runs, for example `lint`, with every check still green; the file is not in `riskyPaths`. | #202 | `scripts/afk/gates.mjs`, `package.json` | done (2026-12-23): such a change needs `approved` (T-58, spec §10); a dependency or another script does not |
| 21 | An e2e test failed once in CI and passed when the job ran again: "keeps the typed profile name" found `TesterRenamed` in the field instead of `Renamed`. Probably `fill()` ran before React hydrated the form; not reproduced. | CI of #224 (2026-12-24) | `apps/e2e/src/specs/expired-session.spec.ts` | done (2026-12-25): reproduced with held scripts. The server sends the field empty and hydration writes the saved name; when that happens between the select and the insert of `fill()`, the text lands behind the name. Both tests of the profile name wait for the saved name first |
| 22 | Open findings of the team-lead pilot: a reviewer tick can be logged under the wrong item; the guard denies a plain read that names the push stamp; a run killed by a signal is charged 0; the scratch-worktree allowance ignores `--git-dir`, `GIT_DIR=` and `env -C`; a resume after a passed `implement` loses `UI:` and `KNOWLEDGE-DELTA:`; a resumed `gate` costs a model tick; a story at its cost cap hits it again after `needs human` is removed. | SDD-05 (2026-12-22 and 23) | `scripts/afk/`, `scripts/ops/guard-bash.mjs`, `.claude/skills/afk-*` | done (2026-12-24): T-130, T-131 and T-132. The guard also asks about `git checkout <path>` without `--`, which overwrote work without a question |
| 23 | A phase that wants to see a new test fail on the old code can overwrite committed files with those of `main`, and then cannot bring them back: the guard denies a `git checkout` of paths, because it overwrites uncommitted work. The `fix` round of #230 stopped on it with finished work. | #230 (2026-12-24) | `.claude/skills/afk-*`, `.claude/agents/afk-implementer.md` | done (2026-12-24): `phase-rules.md`, "Old or broken code runs only in a scratch worktree", gives the commands, and both modes of `afk-implementer` point to it; the guard is unchanged |
| 24 | Step 2 of "Old or broken code" in `phase-rules.md` had no command for a source file that the commit itself added: `git show <commit>^:<path>` fails for it and leaves an empty file. | review of #265 (2026-12-24) | `phase-rules.md` | done (2026-12-24): the step removes such a file from the copy with `rm` |
| 25 | The bash guard asked about `git clean -f -n`, a dry run, and let `env -S <command>` pass unread. | #243, review of #270 (2026-12-24) | `scripts/ops/guard-bash.mjs` | done (2026-12-24): T-134 |
| 26 | `pnpm afk:comment` failed in a repository without a root `.env.example`. | set-up of a second repository (2026-12-24) | `scripts/afk/redact.mjs`, `afk.config.json` | done (2026-12-24): T-135 |
| 27 | GNU `env` takes shortened long options, so in `env --uns HOME -S '<command>'` the bash guard took `HOME` for the command and did not reach the `-S`. The same went for `--chd` and `--arg`. | review of #271 (2026-12-25) | `scripts/ops/guard-bash.mjs` | done (2026-12-25): the guard knows every shortened form of the three options (T-134) |

## Acceptance criteria
- Every item is either fixed, moved into the card named under "Natural home" (edit that card), or closed with a one-line reason here.
