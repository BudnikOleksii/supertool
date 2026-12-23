---
id: DEP-15
title: Finish the fixture harness of DEP-14, and measure the `node` test environment
workstream: WS2
status: done
depends_on: [DEP-14]
touches: [packages/lint-config/contour/]
size: S
human_gate: false
---
## Goal
The fixture harness leaves nothing behind when an oxlint run crashes and has a test for its concurrency limit. The numbers show whether tests without a DOM should leave jsdom.

## Context
- The review of #171 (DEP-14, part 2) left two remarks. A crash of one oxlint run ended `pnpm lint:arch:fixtures` with exit code 1, as it should, but the process exited while the other checks still ran, so their `supertool-contour-*` directories stayed in the temporary directory. And no test noticed when the harness ignored the limit of `contour/concurrency-limit.mjs`.
- The jsdom setup was about 60 % of the time Vitest reports for `apps/money-tracker`, and 29 of its 74 test files are `*.test.ts`, most of them without a DOM.

## Scope
1. `checkFixtures` waits until every check has ended before it passes a crash on, so each check removes its temporary directory.
2. `contour/fixture-harness-runs.test.mjs` covers both: no directory is left after a crash, and the number of oxlint runs at once equals the number of cores.
3. The `node` environment is measured in CI. The switch happens only if the job `test` gets faster by at least 15 s and every test stays.

## Out of scope / measured
**The test environment stays as it is: the gain is about 7.5 s, below the 15 s.**

The measured variant, in `apps/money-tracker` and `packages/{entities,widgets,app-shell,shared/lib}`: two inline Vitest projects per package, `*.test.ts` in `node` and `*.test.tsx` in `jsdom`. Three `*.test.ts` files that need a DOM got a `// @vitest-environment jsdom` comment; without it they fail with `document is not defined`. There is no list of files to keep. `ui` and `shell` have only `*.test.tsx`, and `adapters/auth` uses jsdom on purpose.

Both variants on the same runner, in the order before, after, after, before (run `51196491687`), seconds of `pnpm test` without Storybook:

| Runner | Before | After | Difference of the means |
|---|---|---|---|
| 1 | 86, 85 | 77, 79 | 7.5 |
| 3 | 77, 81 | 73, 73 | 6 |
| 4 | 84, 78 | 73, 71 | 9 |

Runner 2 stopped in its first "before" step with the known `57P01` flake of the API specs (`docs/ai/knowledge/testing.md`).

Each variant on its own runner, four rounds (run `51195656644`), seconds:

| What | Before | After | Difference of the means |
|---|---|---|---|
| Step `Run tests` | 81, 129, 121, 104 | 117, 77, 115, 76 | 12.5 |
| Whole job | 102, 145, 137, 130 | 134, 96, 138, 95 | 12.75 |

The second table mixes in the speed of the runners, so the first one decides; both are below 15 s. All eight jobs of the second table ran 307 test files with 2671 tests.

A likely reason for the small gain: `@supertool/api` took longest in all eight jobs, and its specs do not use jsdom.

## Acceptance criteria
- The crash tests fail against the harness of DEP-14, and the limit test fails when the harness ignores the limit.
- `pnpm lint:arch:fixtures` still checks every fixture.
- No test is removed.

## Verification
- `pnpm turbo run test --filter=@supertool/lint-config --force`
- `pnpm lint:arch:fixtures`
- Let the oxlint runs of one check throw: exit code 1 and an empty temporary directory (33 directories were left before this card).

## Follow-ups
Nobody works on these until the trigger comes; the orchestrator session then makes a card or an issue.

- To make the job `test` shorter, look at the specs of `@supertool/api` first. Trigger: the job takes longer than 3 minutes on `main`.
- A harness that is interrupted (Ctrl-C) can still leave its temporary directories. Trigger: the next change of `contour/fixture-harness.mjs`.
- `getLintCaseList` still runs the cases of one check with a plain `Promise.all`, so after a crash the other runs of that check are not waited for. No directory is left behind. Trigger: the same.
