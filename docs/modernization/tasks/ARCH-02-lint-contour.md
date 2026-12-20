---
id: ARCH-02
title: Wave 0 — enforcement contour (oxlint JS plugins, negative fixtures, suppressions, CI)
workstream: WS3
status: todo
depends_on: [ARCH-01, DEP-02]
touches: [packages/lint-config/, scripts/check-fixtures.mjs, "**/.oxlintrc.json", "**/oxlint-suppressions.json", .husky/pre-push, .github/workflows/ci.yml, package.json]
size: L
human_gate: false
---
## Goal
Make every architectural invariant from ARCH-01 a blocking machine check before any code moves. A rule counts as done only when its negative fixture fails (T-08).

## Context
- `workstreams/ws3-architecture.md` → "The enforcement contour"
- Notion "механізми автоматичного контролю" (summarized in ws3): false-green rules, a separate rule ID for every rule, `--suppress-rule` per rule, and stale suppressions fail CI.
- pdfaid `packages/lint-config/rules/*`, `packages/lint-config/fixtures/`, `scripts/check-fixtures.mjs`, `oxlint/base.oxlintrc.json`. Learn the shape from them; write our own code (T-19).
- The `jsPlugins` config shape reported by DEP-02.

## Sub-tasks
- **02a — Infrastructure (first).**
  - A JS-plugin package inside `packages/lint-config` (or `packages/lint-config/rules/`).
  - The fixture harness `scripts/check-fixtures.mjs`. For each rule it lints `fixtures/<rule>/bad/**` and `good/**`, and fails if a bad fixture produces no error, or if a good one produces any error. It also fails on a disable comment that suppresses nothing, and on a lowered rule that is missing from the allow-list.
  - The pre-push hook and the CI job `arch-contour`.
  - The `pnpm lint:prune-suppressions` script.
- **02b — `package-boundaries`.**
  - The package map with the allowed edges, plus `unclassified-package`.
  - Every package must also declare in `package.json` only the dependencies the graph allows.
- **02c — slice and segment rules** (`features-boundaries`, `surfaces-boundaries`, `strict-context`):
  - `no-cross-slice-import`, `private-access`, `slice-public-api`, `slice-segments` (banned dirs), `segment-direction`, `private-hook-reactions`, `segment-store` (zustand only in `model`), and repo-wide `no-effector` (T-15);
  - surfaces: no state;
  - `no-direct-create-context`.
- **02d — vendor isolation** (`adapter-boundaries`):
  - `process.env` only in `adapter-env`;
  - `localStorage`/`sessionStorage` only in `adapter-key-value-store`, including the `window.` and `globalThis.` forms;
  - cookies only in `adapter-cookies`;
  - `@hey-api/*` and the generated SDK only in `adapter-backend-api`;
  - `better-auth` only in `adapter-auth`;
  - `@base-ui/*` only in `shared/ui` (from DEP-09d).
- **02e — follow-ups from AI-02**: any prose conventions that can become rules, such as `FC<Props>`.

02b, 02c and 02d can run in parallel once 02a is merged.

**Rules for target paths that don't exist yet are active from day one.** Rules that hit existing legacy code are measured with `--suppress-rule <id>` per rule into per-package `oxlint-suppressions.json`. Those are descending limits: never use `--suppress-all`.

## Acceptance criteria
- Every invariant row in ARCH-01 has a rule ID and at least one bad and one good fixture. `check-fixtures` is green.
- Disable-comment abuse is covered by fixtures for every bypass form.
- The baseline suppression counts are committed and printed by a summary script.
- Lint runs on pre-push and in CI and blocks.
- A nested `packages/lint-config/AGENTS.md` explains how to add a rule and its fixture (T-09).

## Verification
`node scripts/check-fixtures.mjs`, `pnpm lint --force`. Also introduce one deliberate violation in a scratch commit and show that CI goes red.
