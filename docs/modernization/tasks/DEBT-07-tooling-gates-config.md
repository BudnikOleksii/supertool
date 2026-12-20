---
id: DEBT-07
title: Carried-over debt — tooling, gates and runtime config
workstream: backlog
status: todo
depends_on: []
touches: [scripts/, apps/api/tsconfig.json, apps/api/package.json, apps/money-tracker/src/i18n/, docker/]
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
| 1 | No gate links the theme/locale switcher constants (`THEME_OPTION_LIST`, `LOCALE_CODE_LIST`) to their message keys; a new option without a key fails only at runtime. Add a constants ↔ messages check to the parity script. | 1-8 | `scripts/check-i18n-parity.mjs`, `packages/shell/` | AI-05 or standalone | do (story: i18n parity script and API tsconfig) |
| 2 | The i18n parity script is brittle: an empty `{}` namespace flattens to no key, and malformed JSON throws a raw `SyntaxError` instead of a per-file report. | 1-4 | `scripts/check-i18n-parity.mjs` | standalone | do (story: i18n parity script and API tsconfig) |
| 3 | `i18n/request.ts` dynamic-imports the locale messages with no fallback; a third locale without message files throws at runtime before the parity gate runs. | 1-4 | `apps/money-tracker/src/i18n/request.ts` | when a third locale is added | closed: already handled — `apps/money-tracker/src/i18n/utils/get-messages-by-locale.ts` falls back to the default locale per namespace; the item was inaccurate |
| 4 | `db:migrate` calls drizzle-kit through its internal `./node_modules/drizzle-kit/bin.cjs` path (needed for `--env-file-if-exists`). Re-check on every drizzle-kit upgrade. | 1-2 | `apps/api/package.json` | DEP-06 | closed (trigger: a drizzle-kit upgrade breaks the path; `db:migrate` then fails loudly) |
| 5 | `apps/api/tsconfig.json` has `"types": ["multer"]`, which disables auto-inclusion of other `@types`; node typings arrive only transitively. Consider `["multer", "node"]`. | 5-1 | `apps/api/tsconfig.json` | DEP-03 | do (story: i18n parity script and API tsconfig): the one-line `types` change rides along |
| 6 | Type-aware oxlint rules (`no-floating-promises`, `no-misused-promises`) were dropped because type-aware mode needed the experimental `oxlint-tsgolint`. Revisit when oxlint type-aware mode is stable. | 1-1 | `packages/lint-config/configs/base.json` | DEP-02 | closed (trigger: the owner approves the `oxlint-tsgolint` dev dependency; see Triage) |
| 7 | ~~The vendored `ui-ux-pro-max` skill tells agents to run `sudo apt update && sudo apt install python3`.~~ Closed by AI-08 (2026-12-20): the skill was removed. | 1-1 | — | AI-08 | closed by AI-08 |
| 8 | `outputFileTracingRoot` in `next.config.ts` and the hard-coded `CMD` + standalone COPY layout in `web.Dockerfile` are coupled with no shared constant or build-time assertion. | 1-7 | `apps/money-tracker/next.config.ts`, `docker/web.Dockerfile` | standalone | closed: breaks only when the app layout changes, and ARCH-09 changes it on purpose (09d re-checks the Dockerfile) |

## Acceptance criteria
- Every item is either fixed, moved into the card named under "Natural home" (edit that card), or closed with a one-line reason here.
