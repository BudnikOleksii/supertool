---
id: SDD-04
title: GitHub bootstrap — labels, branch protection, merge settings, identity
workstream: WS4
status: done
depends_on: [SDD-01]
touches: [GitHub repo settings (outward-facing), .github/]
size: S
human_gate: true
---
## Goal
Prepare the repo on GitHub to act as the coordination bus.

## Scope
- **Labels.** Create every label from the config: run `bootstrap-labels.mjs` from SDD-02, or `gh label create` if SDD-02 hasn't landed yet. Give them colours and descriptions.
- **Protect `main`.**
  - Required checks: the existing CI jobs plus `arch-contour`, `ai-setup` and `e2e` once they exist.
  - Once DEP-10 lands, require only its aggregate `ci-ok` job: individually required jobs that DEP-10 skips by path would never report and would block the PR.
  - Squash-only merges, auto-delete of head branches, and no direct pushes.
- **Identity (T-18).** Single owner account. Document how human approval works: the `approved` label plus a human comment with no marker.

## Human gate
Every change to GitHub settings is outward-facing. Show the exact `gh` commands and get approval before running them.

## Acceptance criteria
- `gh label list` matches the config.
- Protection of `main` is visible in `gh api repos/:owner/:repo/rules/branches/main` (the repo uses a ruleset, not classic branch protection).

## Outcome so far (2026-12-20)
- **The repository is public**, not private as older docs said. The owner confirmed it stays public. `CLAUDE.md` is corrected; `docs/sdd/spec.md` §11 states the consequence for the framework.
- **Ruleset "Base" (id 17687316) on the default branch**, updated with the owner's approval: deletion and force-push blocked, pull request required (0 approvals), **squash only**, and **required status checks** `lint`, `fmt-check`, `type-check`, `stylelint`, `build`, `test`, `i18n-parity`, `client-drift` with `strict: false`. No bypass actors: the owner cannot merge a red or pending PR either.
- **Repo merge settings:** squash on, merge commits and rebase merges off; head branches are deleted on merge (was already on).
- **Identity (T-18)** is documented in `docs/sdd/spec.md` §11: a human instruction is an unmarked comment from a login in `humans`; human approval is the `approved` label applied by such a login.

## Labels (2026-12-20, owner-approved)
- `pnpm afk:bootstrap-labels --dry-run` listed 14 creates and 1 update (the description of `bug`); the owner approved the list, then `pnpm afk:bootstrap-labels` ran: `createdCount 14`, `updatedCount 1`.
- A second `--dry-run` reports `unchangedCount 15`, `createdCount 0`, `updatedCount 0`: `gh label list` matches `afk.config.json`. The repo's older labels (`documentation`, `CI/CD`, `security`, …) are left as they are.

## Follow-ups
- Done 2026-12-20 (owner-approved): ruleset "Base" requires only `ci-ok`, which aggregates every CI job including `e2e`. `arch-contour` (ARCH-02) and `ai-setup` (AI-05) become required by joining the `needs` of `ci-ok`; the ruleset does not change again for them.
- Each change to the ruleset needs the owner's approval of the exact command.
