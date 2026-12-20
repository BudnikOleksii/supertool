---
id: SDD-05
title: Team-lead role (story-cycle → issue-driven), piloted on ARCH slices
workstream: WS4
status: todo
depends_on: [SDD-03, SDD-04]
touches: [.claude/skills/afk-team-lead/, .claude/agents/afk-*.md, .claude/skills/story-cycle/ (delete at the end)]
size: L
human_gate: true
---
## Goal
One `ready` story issue goes to a merged PR without a human in the loop, and several stories can run in parallel.

## Context
- `.claude/skills/story-cycle/SKILL.md`: the state machine, the NEXT directive, the Autonomy Preamble, and the visual-QA discipline. Port its ideas; don't copy its BMAD coupling.
- Notion "1. Ролі" → Team lead
- superpowers: subagent-driven development (implementer → spec reviewer → quality reviewer)
- Matt Pocock: TDD, diagnosing-bugs

## Scope
- **State machine per story.** Each heavy phase runs in a fresh subagent:
  1. Claim. Create the worktree and branch `TOOLS-<issue#>/<slug>`.
  2. Write the change folder `docs/changes/<issue>-<slug>/` (proposal, tasks, spec delta; design only when needed): a spec-writer subagent, then a spec-reviewer subagent, at most 2 rounds (spec §9, T-39). For ARCH-08 slices the proposal links to the card, `tasks.md` holds the slice-migration Inventory + Mapping, and the delta is the baseline spec of the migrated behaviour.
  3. Implement with TDD (implementer subagent). Run the gates (lint, types, tests, fixtures) with `--force`. As the last step, apply the delta to `docs/specs/<capability>/spec.md`, move the change folder to `docs/changes/archive/`, and write the knowledge delta (or state there is none).
  4. Local code review plus visual QA for UI work: both themes and interactive states, holding the dev-server lock.
  5. Open the PR with `closes #N`. Return `AFK-NEXT: wait` for CI and reviews. Do fix rounds, at most 3, then `needs human`.
  6. When `gates.mjs` passes, the runner (not the model) squash-merges at the reviewed head SHA, closes the story, runs `unblock.mjs` (T-32), pulls `main`, and removes the worktree.
- **Retry limits and safety** come from the spec.
- **Pilot.** Turn 3–5 ARCH-08 slices into `story` issues with `Blocked by` edges. Run 1 instance. A second instance is allowed only after prototype check 2 passed and the machine load of one full story is measured (T-35).
- **Measure.** Prototype check 3 (median cost of the first three size-M stories against the 50 USD threshold). Cost per story, the number of fix rounds, and how often `needs human` happens. Write the numbers to `docs/sdd/pilot-report.md`.
- **Retire `story-cycle`.** Delete the skill once the pilot passes.
- **Move the remaining cards.** The remaining modernization cards become issues (README → "After SDD-05 lands").

## Human gate
The human watches the first story tick by tick (`--once`) before parallel runs are allowed.

## Acceptance criteria
- At least 3 stories are merged autonomously with all gates green, with no human commits on those PRs.
- No double claims and no dangling claims across the pilot.
- `pilot-report.md` is written.
