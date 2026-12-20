---
id: SDD-01
title: Close open questions and write the framework spec
workstream: WS4
status: done
depends_on: []
touches: [docs/sdd/, docs/modernization/decisions.md]
size: M
human_gate: true
---
## Goal
Turn the Notion draft into one committed spec that SDD-02..10 can implement without guessing.

## Context
- `workstreams/ws4-sdd.md`: a summary of the draft.
- The Notion draft is the source and is still changing, so fetch it again: https://app.notion.com/p/42efe0c4a15b803eae56c27f9baa6bad and its 6 subpages.
- `.claude/skills/story-cycle/SKILL.md`: the state machine and NEXT directive to evolve.
- Decisions T-17 (no plugin), T-18 (single account), T-21 (story = file spec + issue status), T-22 (risky paths), T-25 (own reviewer instead of CodeRabbit), T-26 (name `afk`).

## Steps
1. **Grill the human (async is fine).** Ask about every open question in ws4 → "Still open in the draft". Each question has options and a recommended answer, one round at a time.
2. **Write `docs/sdd/spec.md`.** It must cover:
   - roles: inputs, outputs, labels before and after;
   - the full label set and the config format;
   - the marker grammar;
   - the tick protocol and AFK-NEXT;
   - the claim protocol: TTL, heartbeat, tie-break;
   - the merge policy and risky-path gates;
   - the runner contract;
   - safety limits;
   - prompt-injection rules;
   - the model per role;
   - notifications.
3. **Write `docs/sdd/prototype-checks.md`.** List the three prototype questions with their success thresholds, for example "2 instances never double-claim in 50 trials".
4. **Update Notion.** If the human wants it, update the Notion draft with the decisions; ask first.

## Human gate
The human approves the spec and closes the decisions.

## Acceptance criteria
- Every SDD question from ws4 → "Still open in the draft" is closed in `decisions.md`.
- `docs/sdd/spec.md` is merged. SDD-02..10 cards are updated if the spec changed their scope.

## Outcome
- Interview held 2026-12-20 in four rounds; every question is closed as T-30 to T-39 in `decisions.md`.
- `docs/sdd/spec.md` and `docs/sdd/prototype-checks.md` are written.
- Cards updated to match the spec: SDD-02, SDD-03, SDD-05, SDD-06, SDD-07, SDD-10.
- Beyond the draft's open list, the interview also settled: story-long claims with a 90-minute TTL, script-only idle / CI-wait / merge, the OpenSpec-shaped spec workflow, and the knowledge-delta step.

## Follow-ups
- Update the Notion draft after this PR merges (the human agreed): mark the closed questions on pages 2, 4 and 5, replace "окремий плагін" in "Прийняті рішення", and point to `docs/sdd/spec.md` as the source of truth.
- ARCH-01 fixes the capability list for `docs/specs/` and adds the baseline-spec step to ARCH-07 and ARCH-08.
- The budget numbers (30 / 5 USD per tick, 150 USD per day, 150 USD per story, 50 USD median) are estimates; SDD-03 and SDD-05 replace them with measured values.
