---
id: SDD-07
title: Product manager + PRD reviewer roles (async grilling, PRD PR, story materialization)
workstream: WS4
status: done
issue: 246
depends_on: [SDD-05]
touches: [.claude/skills/afk-{product-manager,prd-reviewer,setup}/, docs/product/]
size: L
human_gate: true
---
## Goal
Take an approved concept to a merged PRD and `story` issues that the team lead can execute.

## Context
- Notion "1. Ролі" → Product manager, PRD reviewer; "2. Стани" → story materialization; "3. Протокол" → async grilling
- BMAD discovery ideas: brief/PRFAQ → PRD → (architecture?) → epics/stories
- Matt Pocock: grill-me, to-tickets (vertical slices, blocking edges, expand-contract)

## Scope
- **Moved to #365 (owner, 2026-12-28).** Interactive setup skill (`/afk-setup`), for a new product or tool: what we build, for whom, and why → a product brief in `docs/product/`. This replaces the BMAD analyst/PM flow for new supertool tools.
- **PM tick.**
  1. Take `approved concept` and set it to `in discovery`.
  2. Research.
  3. Grill the human asynchronously: numbered questions with recommended answers, `needs input`, release the claim. At most 2 rounds.
  4. Write the PRD and stories in `docs/product/prds/<NNN>-<slug>/` as a PR labelled `PRD`.
  5. After the merge the runner, not the product manager, creates the story issues (T-155, part 1: #363).
- **PRD-reviewer tick.** Checks completeness, testable acceptance criteria, story size (one agent context each), ordering, and consistency with the architecture doc and earlier PRDs.
- **No architecture phase (T-31).** Every PRD has a mandatory "Architecture impact" section; a real impact edits `docs/architecture/target-architecture.md` in the same PRD PR.
- **Approval and merge (T-30).** Reviewer `pass` for the head SHA plus the human's `approved` label; the runner merges and creates the stories (T-155, part 1: #363).
- **Decided (T-156).** The PM writes only story files; the spec writer of each story writes the delta.

- **The issue is the one source of a story's requirements (T-120).** The issue the runner creates holds the lists `## Behaviour` and `## Acceptance criteria` in full, not a link to the story file; `pnpm afk:criteria list --issue <n>` must print them. Until this role exists, a story without criteria stops at `needs human`; then sending it back to the PM replaces that stop.

## Human gate
The first PRD goes through end to end with the human.

## Acceptance criteria
- One real concept becomes stories that the team lead then picks up.

## Outcome (2026-12-28)
Concept #362 (recurring transactions) became [PRD 001](../../product/prds/001-recurring-transactions/prd.md) (#368) and the stories #369 to #377; the team lead built the first one (#380). One round of seven questions, three reviews, two fix rounds, 7.20 USD. The PRD reviewer found two gaps that would have reached the code: what the list shows after a save, and a missing lower bound for missed dates. The setup skill is #365.
