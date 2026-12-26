# Tasks

Story: #306, together with #290

No behaviour change

Only the afk loop and its tests change. No living spec covers them; `docs/sdd/spec.md` §12 is their contract.

## 1. The test that did not end (#306)

- [x] 1.1 A loop that does not end in time shows its log, output and processes (`testing/loop-repository.mjs`).
- [x] 1.2 The cause: the `git maintenance` that a `git fetch` starts in the background prunes the entry that `git worktree add` has just created. The tick fails, and the loop waits for its backoff.
- [x] 1.3 `addWorktree` tries again after that error, at every place that adds a worktree. Tests in `add-worktree.test.mjs`.
- [x] 1.4 The test repeated on CI runners under load. The result is in the pull request.

## 2. A stale list of blocked stories (#290)

- [x] 2.1 `unblockStories` skips a story that no longer carries `blocked`. Tests in `unblock.test.mjs` and `afk-loop.test.mjs`; they fail on `main`.

## 3. Small findings of the reviews of #307 and #313

- [x] 3.1 `afk-implementer.md`: `UI:` is decided on the diff of the branch, not of the round. The proof is the first UI story with a second round of `implement`: its status keeps `UI: yes`.
- [x] 3.2 One whitespace rule for the two patterns of the `UI:` line in `claim.mjs`.
- [x] 3.3 A test that `environment.ts` and `docker-compose.yml` read only the port names that the runner sets.

The text of the code reviewer's skill and `docs/sdd/spec.md` §3.3 row 10 still name the local review as a gate for every story. #262 updates them when its trial ends.
