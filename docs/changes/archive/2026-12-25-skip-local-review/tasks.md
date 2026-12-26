# Tasks

Story: #262

No behaviour change

Only the phases of the afk team lead change. No living spec covers them; `docs/sdd/spec.md` §3.1 is their contract.

## 1. The next phase after `implement` (behaviours 1, 2)

- [x] 1.1 Skill of the team lead, sections 2, 5 and 6: `UI: no` goes to `pr`, `UI: yes` or no line goes to `review`.
- [x] 1.2 `afk-implementer.md`: `UI: yes` also when `visual-qa.md` requires visual QA, because `UI: no` now ends the only phase that does it. `afk-reviewer.md`: the branches for `UI: no` go away.

## 2. A story that comes back (behaviour 3)

- [x] 2.1 `getLastStatus` in `claim.mjs` reads `phase=review` with `UI: no` as `pr`. The held story, the resume and the takeover all use it. Tests in `queue.test.mjs`, `claim.test.mjs` and `afk-loop.test.mjs`; they fail on `main`.
- [x] 2.2 The runner no longer reads the `UI:` line for the lock: a `review` phase now always needs it (T-80).

## 3. The pull request (behaviour 4)

- [x] 3.1 Section 7 of the skill: the body carries the line `Local review: skipped, the story has no UI (T-144).`

## 4. Docs and gates

- [x] 4.1 `docs/sdd/spec.md` §3.1 and §12; T-144 in `decisions.md`.
- [x] 4.2 `pnpm afk:specs check` and `pnpm gates`.

The live proof (one story of each kind) and the list of the 8 trial stories come after the merge, on #262: the loop runs the code of `origin/main`, so it cannot run this branch.
