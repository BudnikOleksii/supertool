---
id: SDD-09
title: Bug hunter; a bug is a story
workstream: WS4
status: done
issue: 248
depends_on: [SDD-05, ARCH-03]
touches: [.claude/skills/afk-{bug-hunter,bug-fixer}/, .claude/commands/fix-issue.md (delete at the end)]
size: M
human_gate: false
---
## Goal
The app is explored for bugs regularly, and every confirmed bug is fixed together with a regression test.

## Context
- The ARCH-03 e2e suite, plus the playwright-cli memories (`live-ui-capture-gotchas`, seed reset)
- `.claude/commands/fix-issue.md` (seed)
- Matt Pocock: diagnosing-bugs (deterministic repro first)

## Scope
- **Bug hunter** (runs every 12 h, holds the dev-server lock).
  - Walk the key flows and edge cases. Watch the console and network.
  - Deduplicate against open and closed `bug` issues.
  - Use the issue template: steps, expected vs actual, environment, logs with secrets redacted.
  - Backpressure: stop at N open bugs.
- **Bug fixer.**
  1. Claim the `bug`.
  2. Get a deterministic repro.
  3. Write a regression test that **fails before the fix and passes after it**, and prove both in the PR.
  4. Fix it.
  5. Open the PR. It goes through the same gates as the team lead's work.
- **Exit.** Delete `fix-issue.md`.

## Acceptance criteria
- One seeded or real bug goes through hunt → issue → fix PR → merge with no human in the loop.

## Outcome (2026-12-28)
The owner settled the open points (T-161). The hunter exists: the skill `afk-bug-hunter`, `pnpm afk:bugs` and the role in the runner. The fixer role is not built, because a bug is a story and the team lead fixes it. The hunt is started by hand, not every 12 hours. `fix-issue.md` is deleted.

**Not proven yet.** No bug has gone from a hunt to a merged fix. The first hunt runs after #377, on the new screens of recurring transactions. With `ready` in the hands of the owner, one human step stays in that way on purpose.
