# Tasks

Story: #291

No behaviour change

Only the afk runner changes; the app stays the same. No living spec covers the runner; T-142 in `decisions.md` and `docs/sdd/spec.md` §12 do.

## 1. The pause (behaviours 1 to 4)

- [x] 1.1 `roles.<role>.idleMinutes` in the schema, optional and at least 1; the code reviewer has 3.
- [x] 1.2 After an idle tick without a model `pauseAfterTick` waits `idleMinutes` and resets the backoff. A test has six empty ticks in a row before the PR appears; it fails on the code of `main`.
- [x] 1.3 A crashed tick and a paid tick that ends with `idle` still walk `backoffMinutes`: one test each, and each fails when its condition is removed.
- [x] 1.4 Regression guards: "walks the backoff 5 → 10 → 20 → 30 → 30 minutes while idle" for the other roles. `.afk/STOP` ends the pause early, because it goes through `pauseUnlessStopped` as before.
- [x] 1.5 After the merge of #292: a failed update of the loop walks `backoffMinutes`, and a stop signal during an idle tick starts no `idleMinutes` pause: one test each, and each fails when its rule is removed. One more test has `.afk/STOP` end an `idleMinutes` pause early.

## 2. Proof, docs and gates

- [x] 2.1 The GitHub requests of one idle tick, counted on the live queue.
- [x] 2.2 T-142 in `decisions.md`, `docs/sdd/spec.md` §5 and §12.
- [x] 2.3 `pnpm afk:specs check` and `pnpm gates`.
