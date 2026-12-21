---
id: ARCH-04
title: Wave 1 — shared/{ui,core,config,lib} packages
workstream: WS3
status: todo
depends_on: [ARCH-02, DEP-09]
touches: [packages/shared/, packages/ui/, packages/next-shared/, apps/api/ (imports only), "apps/**/package.json", "**/tsconfig*.json", packages/lint-config/ (package map)]
size: M
human_gate: false
---
## Goal
Create the bottom layer of the target architecture and move the existing shared code into it.

## Context
- `docs/architecture/target-architecture.md` §1, §2 (edges of `ui`, `lib`, `config`, `core`), §9 (`AppError`), §10 (`createStrictContext`); `docs/architecture/inventory.md` for the per-file mapping of `packages/shared`, `packages/ui`, `packages/next-shared`.
- Decisions: T-44 (dual packages + API import fence), T-45 (`i18n-navigation` in `lib`), T-53, T-54.
- `_sources/arch-2-approach.md` "Нижній шар: shared" and "Межа презентації: сегмент shared/ui"
- pdfaid `packages/shared/{core,lib,config}` (read through `gh api`)

## Sub-tasks (sequential: each rewrites many imports)
- **04-spike (first, short).** Prove the T-44 `exports` mapping on one module: the import shape `@supertool/core/src/<path>` resolves to source types and to built JavaScript for Next.js (bundler resolution), Vitest and NestJS (NodeNext). Record the working `package.json` shape in the card before 04b starts. If it cannot work, stop and ask the human.
- **04a — `packages/shared/ui`.** `git mv packages/ui packages/shared/ui`. The package name stays `@supertool/ui`, which keeps every import working.
- **04b — `packages/shared/core`** (`@supertool/core`). No React, no vendor code, no dependencies.
  - `app-error/`: `AppError`, `convertToAppError`, `ErrorCode`, `http-status-code` (T-54).
  - `primitives/`: money-as-string helpers (`format-amount`, `normalize-amount`, the currency option list), `YYYY-MM-DD` date helpers, `full-name`, `with-cache`, `object-values-union`, search-param normalization.
  - `ports/`: created empty; ARCH-05 fills it.
  - `api-contract/` is **not** created here: the generated types move in ARCH-05 `05c`, together with the generator split.
- **04c — `packages/shared/config`** (`@supertool/config`): routes, locales, the i18n namespace registry, the tools registry, the limits shared with the API (pagination, validation, transaction-*, analytics, currency). Switch every `apps/api` import of `@supertool/shared/{constants,types,utils}/*` to `@supertool/config` / `@supertool/core`.
- **04d — `packages/shared/lib`** (`@supertool/lib`): `strict-context/` (`createStrictContext`), `ports-context/` (declaration only), `action-state/` (from next-shared, plus `toActionState`), `i18n-navigation/` (routing + navigation wrapper from next-shared, T-45), `debounce/`.
- **Contour.**
  - Add the new packages to the `package-boundaries` map in the same PR.
  - Shrink the suppressions where possible.
- **Agent docs.** Add nested `AGENTS.md` + `CLAUDE.md` for every new package (T-09).
- **Commit order:** `git mv` first, then switch consumers, then reshape. No behaviour change.

## Acceptance criteria
- All gates, the e2e suite and `check-fixtures` are green.
- After this card `packages/shared` (legacy) holds only `src/generated` and the generator config, recorded in a debt table and owned by ARCH-05 `05c`; `packages/next-shared` holds only the API client factory and the i18n utilities, owned by ARCH-05 `05c` and ARCH-09 `09c`.
- `apps/api` imports no `@supertool/shared/{constants,types,utils}` path.
- The suppression counts did not grow.
- 04a renames every banned directory of `packages/ui/src` (`components/**` and any `hooks/`, `types/`, `utils/`, `helpers/`, `constants/`) during the move, so `slice-boundaries/slice-segments` passes for `packages/shared/ui` with no limit (T-72).
- 04a removes the re-export-only `molecules/toaster/toast.ts` during the move, so `slice-boundaries/no-barrel-files` passes for `packages/shared/ui` and the `packages/ui` limit disappears (T-72). A limit does not move with a package.
- 04a switches the two direct `createContext` calls of `packages/ui` (`AlertDialog.tsx` `CancelRefContext`, `DropdownMenu.tsx` `ClosedByOutsidePressContext`) to `createStrictContext` during the move, so `strict-context/no-direct-create-context` passes for `packages/shared/ui` with no limit. 04a creates `packages/shared/lib` with `strict-context/` (`createStrictContext` and its tests) before it moves the two contexts; 04d then adds the rest of `@supertool/lib` (owner, 2026-12-21: the factory moves forward, the order of 04a and 04d stays).

## Follow-ups (found by ARCH-01; handle inside the sub-task named)
- `packages/shared/src/utils/noop.ts` has no importer: delete it in 04b instead of moving it.
- `apps/money-tracker/src/constants/currency-option-list.ts` and `apps/money-tracker/src/app/[locale]/transactions/constants/currency-option-list.ts` are identical: keep one copy in `core/primitives/money` (04b) and drop its `@supertool/ui` type import.
