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
Make every architectural invariant of `docs/architecture/target-architecture.md` a blocking machine check before any code moves. A rule counts as done only when its negative fixture fails (T-08).

## Context
- `docs/architecture/target-architecture.md` §2 (allowed edges), §3 (segments, public API), §6 (Next.js allow-list) and **§14 (the rule table: rule IDs and fixture names; rows 1–29 are this card)**.
- `workstreams/ws3-architecture.md` → "The enforcement contour"
- Notion "механізми автоматичного контролю" (summarized in ws3): false-green rules, a separate rule ID for every rule, `--suppress-rule` per rule, and stale suppressions fail CI.
- pdfaid `packages/lint-config/rules/*`, `packages/lint-config/fixtures/`, `scripts/check-fixtures.mjs`, `oxlint/base.oxlintrc.json`. Learn the shape from them; write our own code (T-19).
- The `jsPlugins` config shape reported by DEP-02.
- Decisions: T-40 (`'use server'` placement), T-44 (API import fence — implemented by ARCH-11), T-45, T-46, T-47, T-48, T-50, T-53, T-55.

## Sub-tasks
- **02a — Infrastructure (first).**
  - A JS-plugin package inside `packages/lint-config` (or `packages/lint-config/rules/`).
  - The fixture harness `scripts/check-fixtures.mjs`. For each rule it lints `fixtures/<rule-id>/bad/**` and `good/**`, and fails if a bad fixture produces no error, or if a good one produces any error.
  - `contour/no-unsanctioned-disable` (row 28) and the suppression-count script `contour/suppressions-descend` (row 29).
  - The pre-push hook and the CI job `arch-contour`.
  - The `pnpm lint:prune-suppressions` script.
- **02b — `package-boundaries`** (rows 1–5).
  - The package map with the allowed edges of §2, including the package types `legacy-app` (for `apps/money-tracker` until ARCH-10), `tooling-app` (`apps/storybook`, T-55) and `test-tooling` (`@supertool/port-fakes`, T-52), plus `unclassified-package`.
  - `declared-dependencies`: every package declares in `package.json` only the dependencies the graph allows.
  - `adapter-isolation` and the sub-path narrowings of `shared-subpaths`.
- **02c — slice and segment rules** (rows 6–15, 26, 27):
  - `slice-boundaries/no-cross-slice-import`, `slice-public-api`, `private-access`, `slice-segments` (allowed segments per layer + banned directory names), `segment-direction` (**`ui → api → model → lib`**, T-47), `segment-imports` (external imports per segment), `no-barrel-files`, `hook-reactions`;
  - `surfaces-boundaries/no-state-no-transport`;
  - `state-boundaries/no-effector` (repo-wide, T-15) and `state-boundaries/segment-store` (zustand only in `features/*/model`);
  - `strict-context/no-direct-create-context` (T-53).
- **02d — vendor and framework isolation** (rows 16–25):
  - `adapter-boundaries/process-env`: only `adapter-env` and root-level `*.config.ts` files (T-48);
  - `adapter-boundaries/web-storage` and `adapter-boundaries/cookies`: `localStorage` / `sessionStorage` / `document.cookie` are banned everywhere, with no adapter exception (no such adapter exists); `next/headers` only in `app-shell/src/composition`;
  - `adapter-boundaries/backend-sdk`: `@hey-api/*` and the generated SDK only in `adapter-backend-api`; no raw `fetch` to `/api/`;
  - `adapter-boundaries/auth-sdk`: `better-auth` only in `adapter-auth`;
  - `adapter-boundaries/ui-vendors`: the allow-lists of T-50 (`@base-ui/*` only in `shared/ui`, from DEP-09d);
  - `adapter-boundaries/console`: only `adapter-error-reporter` and scripts (T-46);
  - `next-boundaries/allowed-modules` (the table of §6, T-45), `use-server-placement` (T-40), `server-only-marker`.
- **02e — follow-ups from AI-02**: any prose conventions that can become rules, such as `FC<Props>`.

02b, 02c and 02d can run in parallel once 02a is merged.

**Rules for target paths that don't exist yet are active from day one.** Rules that hit existing legacy code are measured with `--suppress-rule <id>` per rule into per-package `oxlint-suppressions.json`. Those are descending limits: never use `--suppress-all`.

## Acceptance criteria
- Every row 1–29 of §14 has its rule ID and the listed bad and good fixtures. `check-fixtures` is green. A rule or fixture that had to change name or scope updates §14 in the same PR (knowledge delta).
- Disable-comment abuse is covered by fixtures for every bypass form.
- The baseline suppression counts are committed and printed by a summary script.
- Lint runs on pre-push and in CI and blocks.
- A nested `packages/lint-config/AGENTS.md` explains how to add a rule and its fixture (T-09).

## Verification
`node scripts/check-fixtures.mjs`, `pnpm lint --force`. Also introduce one deliberate violation in a scratch commit and show that CI goes red.
