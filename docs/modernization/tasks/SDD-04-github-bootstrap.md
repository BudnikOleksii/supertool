---
id: SDD-04
title: GitHub bootstrap — labels, branch protection, merge settings, identity
workstream: WS4
status: todo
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
- Branch protection is visible in `gh api repos/:owner/:repo/branches/main/protection`.
