---
id: DEP-13
title: Run the negative tests of the fixture harness on one check
workstream: WS2
status: done
depends_on: [ARCH-02, DEP-10]
touches: [packages/lint-config/contour/fixture-harness.test.mjs]
size: S
human_gate: false
---
## Goal
The CI job `test` stops growing with every new lint-rule fixture, and no check is lost.

## Context
- The owner asked on 2026-12-22 why the tests take more than 7 minutes in CI.
- The step `Run tests` took 513 s on `75eafbc` (run `51153919562`) and 375 s on `bc6dbbc` (run `51162625657`). In the first run `contour/fixture-harness.test.mjs` took 507 s of the 511 s of `@supertool/lint-config`; the next slowest package, `api`, took 122 s.
- The file had ten tests that lint the committed fixtures. Each one ran all 41 checks. One such pass starts 264 oxlint processes: one per lint rule and one per directory case. Nine of the ten tests change the fixtures of one check only.

## Scope
- The nine negative tests copy and run only the fixtures of the check they change.
- "are green" still runs every check over every committed fixture.
- A unit test of `checkFixtures` with three checks replaces what the nine tests covered by accident: a problem is reported wherever its check is in the list.

## Out of scope
- The full pass of "are green", which repeats `pnpm lint:arch:fixtures` of the job `arch-contour`. Removing it is the owner's decision.
- The number of oxlint processes per pass, and the tests of the other packages.

## Acceptance criteria
- No test is removed.
- The tests go red when the harness, a rule or a fixture is broken on purpose.
- `Run tests` is measured in CI before and after.

## Verification
- `pnpm turbo run test --filter=@supertool/lint-config --force`
- Break the harness, a rule and a fixture one at a time, and see a red test each time.

## Outcome (2026-12-22)
- Locally the nine tests take about 1.5 s together; "are green" takes about 32 s.
- 19 deliberate defects were tried one at a time, and each turned at least one test red: 13 in `fixture-harness.mjs`, one in the rule under test, and five that only "are green" can see (another rule reports nothing, its bad fixture is clean, its good fixture violates, its fixtures are removed, fixtures of an unregistered check).
- The CI numbers after the change are in the PR.

## Follow-ups
- What else makes CI slow, and what to do about it, goes to the owner as a plan before any further change.
