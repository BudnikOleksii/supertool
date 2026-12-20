---
id: DEBT-07
title: Carried-over debt — tooling, gates and runtime config
workstream: backlog
status: todo
depends_on: []
touches: [scripts/, apps/api/tsconfig.json, apps/api/package.json, apps/money-tracker/src/i18n/, docker/, .claude/skills/ui-ux-pro-max/]
size: S
human_gate: true
---
## Goal
Close the small gaps in repo gates and build/runtime configuration. Most rows belong inside a card of another workstream; this card makes sure they are not forgotten there.

## Context
- Carried over from the BMAD ledger by AI-03 so nothing is lost when BMAD is retired. None of these items blocks the shipped PoC; each has a conditional trigger.
- Sources (archived, read-only): `docs/history/bmad/implementation-artifacts/deferred-work.md` (the ledger), the epic retros `epic-5…7-retro-*.md` in the same folder, and the story files named in each item.
- Each item was open on `main` at `fc075f3` (2026-12-20). Re-verify an item against the code before you work on it.

## Human gate
The human triages this card first: for each item, decide do / drop / move into another card. Do not start work on the whole card at once.

## Items
| # | Item | Origin | Where | Natural home |
|---|---|---|---|---|
| 1 | No gate links the theme/locale switcher constants (`THEME_OPTION_LIST`, `LOCALE_CODE_LIST`) to their message keys; a new option without a key fails only at runtime. Add a constants ↔ messages check to the parity script. | 1-8 | `scripts/check-i18n-parity.mjs`, `packages/shell/` | AI-05 or standalone |
| 2 | The i18n parity script is brittle: an empty `{}` namespace flattens to no key, and malformed JSON throws a raw `SyntaxError` instead of a per-file report. | 1-4 | `scripts/check-i18n-parity.mjs` | standalone |
| 3 | `i18n/request.ts` dynamic-imports the locale messages with no fallback; a third locale without message files throws at runtime before the parity gate runs. | 1-4 | `apps/money-tracker/src/i18n/request.ts` | when a third locale is added |
| 4 | `db:migrate` calls drizzle-kit through its internal `./node_modules/drizzle-kit/bin.cjs` path (needed for `--env-file-if-exists`). Re-check on every drizzle-kit upgrade. | 1-2 | `apps/api/package.json` | DEP-06 |
| 5 | `apps/api/tsconfig.json` has `"types": ["multer"]`, which disables auto-inclusion of other `@types`; node typings arrive only transitively. Consider `["multer", "node"]`. | 5-1 | `apps/api/tsconfig.json` | DEP-03 |
| 6 | Type-aware oxlint rules (`no-floating-promises`, `no-misused-promises`) were dropped because type-aware mode needed the experimental `oxlint-tsgolint`. Revisit when oxlint type-aware mode is stable. | 1-1 | `packages/lint-config/configs/base.json` | DEP-02 |
| 7 | The vendored `ui-ux-pro-max` skill tells agents to run `sudo apt update && sudo apt install python3`. Remove the skill or fence that text as human-only. | 1-1 | `.claude/skills/ui-ux-pro-max/SKILL.md` | AI-08 |
| 8 | `outputFileTracingRoot` in `next.config.ts` and the hard-coded `CMD` + standalone COPY layout in `web.Dockerfile` are coupled with no shared constant or build-time assertion. | 1-7 | `apps/money-tracker/next.config.ts`, `docker/web.Dockerfile` | standalone |

## Acceptance criteria
- Every item is either fixed, moved into the card named under "Natural home" (edit that card), or closed with a one-line reason here.
