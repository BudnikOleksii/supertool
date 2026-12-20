---
id: DEP-11
title: e2e on pre-push, and Docker resources cleaned up after every use
workstream: WS2
status: done
depends_on: [ARCH-03]
touches: [.husky/pre-push, apps/e2e/, apps/api/test/integration/, package.json, scripts/, docs/modernization/README.md, apps/e2e/AGENTS.md]
size: M
human_gate: false
---
## Goal
Nobody, human or agent, has to remember to run the e2e suite: a push that can affect the app runs it automatically. And no test run leaves containers, volumes or images behind.

## Context
- Requested by the owner on 2026-12-20: "e2e must run before a push, a pre-push hook can do it; an agent should not run it separately every time", and "remove images that are no longer needed; clean up after use".
- Facts on `main` at `2aa21f1`:
  - `.husky/` has `pre-commit` and `commit-msg` only.
  - `apps/e2e` `test:e2e` is `pnpm stack:up && playwright test`: the stack (Postgres + the Playwright browser container) is **never taken down** after a run; `stack:down` exists but nothing calls it.
  - Every API integration spec sets `TESTCONTAINERS_RYUK_DISABLED = 'true'`, so the Testcontainers reaper is off: an interrupted run, or the known `57P01` teardown flake, leaves its Postgres containers running.
  - The suite needs ports `:3000` and `:3001` and Docker; two runs at once on one machine collide.
  - On the owner's machine: about 20 GB of build cache and several Playwright images of old versions (3.4 GB and 2.7 GB).
- `apps/e2e/AGENTS.md`; memory `ci-testcontainers-teardown-57p01-flake`.

## Scope
### Pre-push hook
- **`.husky/pre-push`** runs the e2e suite when the commits being pushed can affect the app, and does nothing otherwise.
  - Decide from the diff between the pushed commits and `origin/main` (the hook receives the refs on stdin). Run for changes under `apps/**`, `packages/**`, `docker/**`, the lockfile, `pnpm-workspace.yaml`, root `package.json`, `turbo.json`. Skip for docs, cards, `.claude/**` and for a push with no commits ahead of `main` (the claim push of a new branch).
  - The path list lives in one small tested script, shared with the CI change detection of DEP-10 when that lands (one source for "what can affect the app").
- **One run at a time on the machine.** Agents work in parallel worktrees. Take a lock that all worktrees share (for example under `$(git rev-parse --git-common-dir)`), wait for it with a timeout, and release it in a trap. A stale lock (dead PID) is taken over. This is the same lock the `afk` runner uses for visual QA (`docs/sdd/spec.md` §12); name and place it so that SDD-03 can reuse it.
- **Clear failure modes.** Docker not running, a port held by a foreign process, or a lock timeout stop the push with a one-line reason and the command to run by hand. The hook never kills a process it did not start.
- **No silent bypass.** `--no-verify` stays available to the human. Agents must not use it: add the rule to `docs/modernization/README.md` (Protocol) and `.claude/skills/afk-preamble` if it exists by then.
- **Update the protocol.** README step 6 and `apps/e2e/AGENTS.md`: agents do not run `pnpm test:e2e` as a separate verification step; the push does it. A card that needs e2e evidence in its PR quotes the hook's output.
- CI keeps its `e2e` job as the backstop (a hook can be skipped; CI cannot).

### Cleanup after use
- **e2e stack.** The stack is taken down (`down --volumes`) after every run, pass or fail, including on Ctrl-C. A `--keep-stack` option keeps it for debugging.
- **Testcontainers.** Find out why the reaper was disabled (git history of the first integration spec) and re-enable it if the reason no longer holds on Docker Desktop 29 / Node 26. If it must stay off, add a global teardown that removes containers labelled with the run's session id, so an interrupted run cleans up on the next start.
- **`pnpm docker:clean`.** One script that removes only what this repo created and no longer needs, and prints what it removed:
  - stopped or orphaned containers labelled `org.testcontainers=true` that are older than one hour;
  - compose projects of this repo other than the default dev stack (`supertool-e2e`, and ad-hoc ones such as `dep01`, `arch03`) with their volumes and locally built images;
  - `mcr.microsoft.com/playwright` images whose tag differs from the version pinned in the catalog;
  - `supertool-*` images not referenced by a running container;
  - build cache older than 24 hours (`docker builder prune --filter until=24h`).
  It never touches the default dev stack's volume `supertool_postgres-data`, running containers, or images and volumes of other projects. A `--dry-run` flag lists without removing.
- **When it runs.** By hand or from the `afk` runner. The pre-push hook removes only what its own run created (its e2e stack, by compose project) and never calls `docker:clean`. *Changed on 2026-12-20, approved by the orchestrator: the original text had the hook also remove stopped Testcontainers containers older than one hour, which on a shared machine can be another agent's.*
- **Agent rule.** Add to the README protocol: an agent that builds images or starts a compose project uses its own project name and removes containers, volumes and images it created before it reports.

## Out of scope
Changing what the suite tests; the CI path filters (DEP-10); running e2e on other ports next to a dev server (an ARCH-03 follow-up).

## Acceptance criteria
- A push with an app change runs the suite and is rejected when a spec fails; a docs-only push and an empty claim push finish in under two seconds without Docker.
- Two pushes started at the same moment from two worktrees both succeed, one after the other.
- After a passing run, a failing run and an interrupted run, `docker ps -a` shows no container created by the run.
- An interrupted `pnpm test` in `apps/api` leaves no Postgres container behind (or the next run removes it).
- `pnpm docker:clean --dry-run` on the owner's machine lists only resources of this repo; the unit tests of its selection logic include a foreign image, a foreign volume and the dev stack's volume as must-not-touch cases.

## Verification
Push three throw-away branches (app change, docs-only, empty); run the two-worktree race; interrupt an e2e run and an integration run and inspect `docker ps -a`, `docker volume ls`, `docker images`.

## Outcome (2026-12-20)
Everything lives in the workspace package `scripts/ops/` (plain Node, no dependencies at run time; unit tests run in `pnpm test`).

- **Hook.** `.husky/pre-push` → `scripts/ops/pre-push.mjs`. It diffs each pushed ref against its merge base with `<remote>/main` and asks `scripts/ops/changed-areas.mjs` (the path map CI uses, DEP-10) whether the `e2e` job is needed. If no merge base is found it runs the suite. When needed it builds the API and the web app (build-time env placeholders are filled only when unset) and runs the suite.
- **Lock.** `scripts/ops/machine-lock.mjs`: lock file `<git common dir>/supertool-locks/devserver.lock`, created atomically, holding pid, purpose and directory. Waits 30 minutes by default; a lock whose holder is dead is taken over. For SDD-03: `node scripts/ops/machine-lock.mjs run devserver -- <command>` or `import { withLock }`.
- **Runner.** `scripts/ops/e2e-run.mjs` is what `test:e2e` and `test:e2e:update` in `apps/e2e` now call: Docker check, lock, port check (`3000`, `3001`, and `5433`/`3200` unless the stack is already up), stack up, Playwright, stack down. `--keep-stack` keeps the stack.
- **Reaper.** Re-enabled: the `TESTCONTAINERS_RYUK_DISABLED` line is gone from all 14 integration specs. The reason recorded in story 1-5 ("a local Docker reaper port-bind timeout") no longer holds on Docker 29.10.2 / Node 26.15.1 / testcontainers 12.2.3: the reaper starts in under a second, the full `apps/api` suite passes with it (51 files, 430 tests), and a run killed with `SIGKILL` while seven Postgres containers were up left none 20 seconds later.
- **`pnpm docker:clean`.** `--dry-run` lists; `--project <name>` limits the run to one compose project (what an agent uses for its own project); `--skip-build-cache` leaves the build cache.

### Deviations from the card
- The hook does not call `docker:clean` (see "When it runs").
- `supertool-*` and Playwright images are removed only when **no remaining container** uses them, running or stopped. The card said "not referenced by a running container"; removing an image under a stopped container would need `--force`.
- A compose project counts as "of this repo" when one of its containers was started from a directory inside the repo or one of its worktrees, or when its name starts with `supertool-`. An ad-hoc project with another name (`dep01`) whose containers are already gone cannot be attributed from its volumes alone and is left; `pnpm docker:clean --project dep01` removes it.
- Stopped Testcontainers containers and the build cache are not specific to this repo: the labels and the cache are machine-wide. The script says so in its output.

## Follow-ups
- **Known risk until BUG-01 is fixed.** `categories.spec.ts` › "deletes a category after confirmation" fails now and then because of a real app defect, and a failure rejects the push. The human pushes again; agents push again once and never use `--no-verify`. The spec is not loosened and no retries are added.
- The hook decides from the diff against `main`, as the card asks, so every push of a branch with an app change runs the suite again (about one minute with warm builds), also when the new commits are docs-only. Deciding from the diff against the already pushed commit would be faster but trusts that the earlier push was verified. Decide after some days of use.
- `docs/sdd/spec.md` §12 names the visual-QA lock `.afk/locks/devserver`. SDD-03 should use the lock of this card instead (same name, under the git common dir, shared by all worktrees) and update that line.
- `.claude/skills/afk-preamble` does not exist on `main` yet; SDD-02 adds it. It needs the "never `--no-verify`" rule when it lands.
- The hook runs with whatever `node` is on `PATH`; with another version than `.nvmrc`, pnpm only warns.
