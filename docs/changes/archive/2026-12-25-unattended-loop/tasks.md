# Tasks

Story: #261

No behaviour change

Only the runner of afk changes. No living spec covers it; `docs/sdd/spec.md` §12 is its contract.

## 1. One process per role and instance (behaviour 1)

- [x] 1.1 `main` takes the lock `afk-<agent>` without waiting, for `--once` too. The machine lock needed no change: a timeout of 0 is a mode that does not wait.
- [x] 1.2 A signal ends the running tick before the process, so that a freed lock never leaves a tick behind.

## 2. The code of `origin/main` for every tick (behaviours 2, 3, 4)

- [x] 2.1 `runner-checkout.mjs`: the checkout, the fetch that writes no shared ref, the install when the lockfile changed.
- [x] 2.2 The process replaces itself when the commit changed; the counters of the loop go along.
- [x] 2.3 A failed update: no tick, one notification, a new try after the backoff.

## 3. Tests

- [x] 3.1 `runner-checkout.test.mjs` runs the real loop against a real repository with fake `gh`, `pnpm` and `claude`. One test merges a new daily cap while the first tick runs.
- [x] 3.2 `afk-loop.test.mjs`: failed updates, the counters after a replacement. The tests of `.afk/STOP`, the daily cap, broken ticks and notifications are unchanged and guard behaviour 5.

## 4. Docs and gates

- [x] 4.1 `docs/sdd/spec.md` §10, §12 and §13; T-141 in `decisions.md`.
- [x] 4.2 `pnpm afk:specs check` and `pnpm gates`.

The live proof with two stories comes after the merge: the loop runs the code of `origin/main`, so it cannot run this branch.
