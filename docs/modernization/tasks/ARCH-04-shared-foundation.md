---
id: ARCH-04
title: Wave 1 — shared/{core,lib,config,ui} packages
workstream: WS3
status: todo
depends_on: [ARCH-02, DEP-09]
touches: [packages/shared/, packages/ui/, packages/next-shared/, "apps/**/package.json", "**/tsconfig*.json", packages/lint-config/ (package map)]
size: M
human_gate: false
---
## Goal
Create the bottom layer of the target architecture and move the existing shared code into it.

## Context
- ARCH-01 doc → `shared`
- `_sources/arch-2-approach.md` "Нижній шар: shared" and "Межа презентації: сегмент shared/ui"
- pdfaid `packages/shared/{core,lib,config}` (read through `gh api`)

## Scope
- **`packages/shared/core`** (`@supertool/core`). No React and no vendor code.
  - `ports/`: only the interfaces needed by ARCH-05, plus `registry`.
  - `app-error/`.
  - `primitives/`: money-as-string helpers and `YYYY-MM-DD` date helpers that exist today in shared/utils.
  - `api-contract/`: generated types only (T-16). Adjust the hey-api output split so types and SDK land in different packages; keep the `client-drift` CI job working.
- **`packages/shared/config`** (`@supertool/config`): constants (pagination bounds, per memory `shared-constants-no-duplication`), routes, the tools registry.
- **`packages/shared/lib`** (`@supertool/lib`): `createStrictContext`, ports-context, `ActionState` (from next-shared).
- **`packages/shared/ui`**: `git mv packages/ui packages/shared/ui`. The package name stays `@supertool/ui`, which keeps every import working.
- **Contour.**
  - Add the new packages to the `package-boundaries` map in the same PR.
  - Shrink the suppressions where possible.
- **Agent docs.** Add nested `AGENTS.md` + `CLAUDE.md` for every new package (T-09).
- **Commit order:** `git mv` first, then switch consumers, then reshape. No behaviour change.

## Acceptance criteria
- All gates, the e2e suite and `check-fixtures` are green.
- `packages/shared` no longer holds anything legacy, or what remains is recorded in a debt table.
- The suppression counts did not grow.
