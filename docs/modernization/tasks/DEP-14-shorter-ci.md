---
id: DEP-14
title: Shorten CI further — no repeated or unneeded work in `test` and `e2e`
workstream: WS2
status: done
depends_on: [DEP-10, DEP-13]
touches: [packages/lint-config/, scripts/ops/changed-areas.mjs, apps/e2e/, .github/workflows/ci.yml]
size: M
human_gate: true
---
## Goal
A full CI run takes about 3 minutes, and a slow test cannot make it long again without anyone noticing.

## Context
- DEP-13 cut the job `test` from 6 to 10 minutes to about 3. After it `test` (181 s) and `e2e` (176 s) set the length of a run (`51167416901`, 4 min 7 s in total).
- The owner approved the plan below on 2026-12-22, including the two items that make a job check less (1 and 5; T-121).

## Measurements
Run `51166797466` on a throw-away branch, two rounds per variant, seconds of the measured step. Runners differ by up to 30 s.

| Variant | Round 1 | Round 2 |
|---|---|---|
| `test` as after DEP-13 | 117 | 150 |
| without the builds of the apps | 98 | 108 |
| the same, harness with four oxlint processes at once | 95 | 121 |
| the same, without the full fixture pass | 73 | 74 |
| … and Postgres with `fsync=off` | 74 | 80 |
| … and one Postgres container for all API specs | 81 | 84 |
| … and `isolate: false` in `ui` and `money-tracker` | red | red |
| only `api` | 44 | 55 |
| everything but `api` | 50 | 66 |
| `e2e` with two workers | 133 | 149 |
| `e2e` with three workers | 114 | 142 |
| `e2e` with four workers | 116 | 135 |
| `check-fixtures`, one oxlint process at a time | 39 | not split |
| `check-fixtures`, four at once | 18 | not split |

## Scope
Part 1, `TOOLS-DEP-14/shorter-test-job`:
1. The full pass over the committed fixtures runs once, in `arch-contour` (`pnpm lint:arch:fixtures`), not again in the unit tests of `@supertool/lint-config`. A unit test covers that the gate exits with 1 for a broken fixture.
2. `apps/e2e/turbo.json`: the task `test` of `@supertool/e2e`, which has no script, no longer builds the API and the web app.
3. Four Playwright workers in CI, as locally.
4. The test timeout of `@supertool/lint-config` is 60 s instead of 600 s.
5. A change in `packages/lint-config/**` only does not start e2e, in CI and before a push.

Part 2, `TOOLS-DEP-14/parallel-fixture-harness`: the harness runs several oxlint processes at once.

Part 3, `TOOLS-DEP-14/storybook-job` (`.github/**`, needs the owner's `approved`): the story tests get their own job, and `test` and `storybook` get a time limit of 6 minutes (T-122).

## Out of scope
Measured or looked at, and not worth it: one Postgres container or `fsync=off` (no gain on the runner), `isolate: false` (56 of 146 `ui` tests fail, because nothing cleans the DOM between files), a separate job for `api` (`e2e` is longer anyway), `turbo --affected` in a pull request (the same, and it can miss tests that read files outside their package).

## Acceptance criteria
- `pnpm lint:arch:fixtures` goes red for a broken rule, a broken fixture, removed fixtures and fixtures of an unregistered check.
- `arch-contour` and `test` run for the same paths.
- The e2e suite is green with four workers.
- `Run tests` and the whole run are measured in CI after each part.

## Verification
`pnpm test --force`, `pnpm lint:arch:fixtures`, `node scripts/ops/changed-areas.mjs --paths packages/lint-config/rules/registry.mjs`, and the CI runs of the three pull requests.

## Outcome (2026-12-22)
Seconds in CI. "Before" is run `51167416901` on `main`, after DEP-13.

| What | Before | After | Pull request |
|---|---|---|---|
| `Run tests` | 131 | 95 | part 1, #170 |
| Job `e2e` | 176 | 144 | part 1, #170 |
| Fixtures step of `arch-contour` | 31 to 37 | 14 | part 2, #171 |
| Job `test`, without the Storybook steps | 181 | in the body of its pull request | part 3 |

## Follow-ups
- `playwright install --with-deps` of the Chromium shell usually takes 11 to 23 s, but it hung for minutes in the run of #170. In its own job it no longer delays the other tests, and the time limit stops it. If it happens again, cache the browser or run the job in the Playwright image.
- A merge into `main` cancels the CI run of the merge before it (17 of the last 60 runs). The next run checks the same code and more, so this stays as it is.
