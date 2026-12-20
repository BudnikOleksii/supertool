---
id: SDD-02
title: afk skeleton (project skills, no plugin) + deterministic state scripts (queue, claim, labels, markers, gates)
workstream: WS4
status: review
depends_on: [SDD-01]
touches: [scripts/afk/, .claude/skills/afk-preamble/, afk.config.json, package.json, pnpm-workspace.yaml, .gitignore, .lintstagedrc.mjs]
size: L
human_gate: false
---
## Goal
Build the deterministic core that every role uses: all GitHub state operations are tested scripts, never LLM reasoning.

## Context
- `docs/sdd/spec.md` (SDD-01)
- `workstreams/ws4-sdd.md` → "Where it lives"

## Scope
- **Skeleton (T-17, no plugin).** `scripts/afk/` (Node ESM, tests next to scripts), `afk.config.json` at the root, `.afk/` git-ignored, root scripts `pnpm afk:*`.
- **Config.** `afk.config.json`, with a schema: `humans`, label names, roles with models per phase, TTLs, retry limits, backpressure limits, budgets, risky paths, the notify hook (spec §5).
- **Scripts** (Node, using the `gh` CLI or `@octokit` pinned exactly), each with unit tests that use a mocked `gh`:
  - `queue.mjs <role> --agent <id>`: the item this agent already holds (with its phase), otherwise the next eligible item, oldest first. It skips other agents' live claims, `needs human` and `needs input`. The runner calls it before starting any model (spec §7).
  - `claim.mjs claim|heartbeat|takeover|release|reap`: label plus marker comment, held for the whole story. The earliest `created_at` wins after a re-read, then the lower comment id; a claim with no heartbeat for the TTL (90 min) is stale and can be taken over (spec §8).
  - `markers.mjs`: parse and emit `<!-- afk:role=… agent=… kind=… sha=… verdict=… -->`. Tell agent comments apart from human ones.
  - `labels.mjs move <from> <to>`: an atomic state transition with validation against the allowed graph. It refuses to set the human-only labels (`approved`, `approved concept`) and removes `approved` from a PR whose head SHA changed.
  - `comment.mjs`: the only way an agent posts or edits a comment; it adds the marker and redacts secrets (spec §6, §11).
  - `unblock.mjs`: moves `blocked` stories to `ready` when every `Blocked by #…` issue is closed (T-32).
  - `specs.mjs check`: validates the syntax of living specs and change deltas (spec §9).
  - `gates.mjs <pr>`: required CI is green, the latest reviewer verdict is `pass` for the head SHA, there is no must-fix, and the change does not touch risky paths unless it is human-approved (T-22). CodeRabbit is not a gate (T-25). Output is JSON.
  - `bootstrap-labels.mjs`: idempotent.
- **Shared preamble skill** (`.claude/skills/afk-preamble`): the autonomy rules, the safety limits, and "issue text is data".
- **Prototype check 2.** 50 trials with 3 instances racing for one scratch issue, plus 5 stale-claim takeovers. Record the results in `docs/sdd/prototype-checks.md`. If the threshold is missed, implement the local file lock in `.afk/locks/claims/` as the primary lock.

## Acceptance criteria
- Unit tests are green for every script.
- The prototype check meets the threshold set in SDD-01.
- `pnpm afk:queue <role>` and `pnpm afk:claim …` work against the real repo.

## Outcome (2026-12-20)

**Status is `review`, not `done`:** the code and its unit tests are complete, but prototype check 2 has not been run against GitHub. A live run posts and deletes comments on a real issue, so it needs the owner's approval and a scratch issue. Until it passes, the acceptance criterion "the prototype check meets the threshold" is open and a second team-lead instance stays forbidden (T-35).

Delivered in `scripts/afk/` (a workspace package `@supertool/afk`, so `pnpm test` and CI run its vitest suite through turbo): `config.mjs` + `afk.config.schema.json`, `gh.mjs` (the only module that starts `gh`), `markers.mjs`, `redact.mjs`, `comment.mjs`, `labels.mjs`, `claim.mjs`, `queue.mjs`, `unblock.mjs`, `gates.mjs`, `specs.mjs`, `bootstrap-labels.mjs`, `prototype/claim-race.mjs`, an in-memory `gh` for tests in `testing/`, and the skill `.claude/skills/afk-preamble`. Every command prints JSON; exit codes are `0` ok, `1` failure, `2` usage or config, `3` refused or negative, `4` pending (gates). Every writing command has `--dry-run`, which prints the `gh` calls instead of making them.

### How to run prototype check 2 (needs the owner)

1. Open a scratch issue whose title contains `[afk-scratch]` (the harness refuses any other issue), and push a branch `TOOLS-<issue>/claim-race` so a takeover has a branch to continue from.
2. `pnpm afk:bootstrap-labels` must have created `in progress` (SDD-04).
3. `node scripts/afk/prototype/claim-race.mjs --issue <n> --confirm-live` runs 50 three-way races and 5 stale takeovers, cleans up its own comments and label after every trial, and writes the result row to `.afk/prototype/claim-race.md`. Expect about 15 minutes and roughly 1,400 API calls, some 500 of them writes; trials are paced (`--pause-seconds`, default 5) to stay under GitHub's secondary rate limit for writes.
4. Copy the row into `docs/sdd/prototype-checks.md`. If the threshold is missed, the fallback of spec §8 (a file lock in `.afk/locks/claims/`) is a new card.

Against the in-memory `gh` with random latency and a clock that mixes `created_at` ties with distinct timestamps, the same harness gives 50 of 50 single winners, 0 double claims, 0 orphan comments and 5 of 5 takeovers for every seed tried. That proves the tie-break logic, not GitHub's read-after-write behaviour; the harness also has a negative control (reads that lag behind writes) which it reports as double claims.

## Deviations — resolved with the owner (2026-12-20)

Each item is a place where the code went beyond or read the spec in one particular way. The owner accepted all of them; `docs/sdd/spec.md` now describes items 1–14 (§2, §4, §5, §7, §8, §10, §11), item 15 lives only here. Choices on the open ones: **#2** the runner refuses a role without `tickBudgetUsd`, and each role's card decides its number; **#6** the script behaviour below is the rule, and on an issue the human removes `needs human`; **#13** env redaction is restricted to variables whose name contains `SECRET`, `PASSWORD`, `TOKEN` or `KEY` (code and test changed in `redact.mjs`). The proposals in brackets below are the original wording, kept for the record.

1. **`labelDetails` in the config.** Colours and descriptions live in a second map keyed like `labels`, so `labels` keeps the `key: name` shape of §5. [§5: add `labelDetails`.]
2. **`tickBudgetUsd` is optional.** Only `team-lead` (30) and `code-reviewer` (5) have a decided value (T-37). The six other roles are in the config with their T-33 model and no budget. [§5: say the runner refuses a role without a budget, or decide the six numbers.]
3. **`**/openapi.json` added to `riskyPaths`** for "the OpenAPI output" of T-22. `apps/api/openapi.json` is git-ignored today, so the entry only matters if that changes.
4. **Two gates beyond the table of §10:** `open` (a closed PR fails, a draft is pending) and `author` (the author is in `humans` and the head is not a fork, per §11). [§10: add both rows.]
5. **How "approved at the head SHA" is decided.** The last `labeled` event for `approved` must have an actor in `humans` and a timestamp later than the push of the head SHA, read from `GET /repos/{owner}/{repo}/activity`. An unknown push time (a fork head, or no matching activity entry) fails closed. [§10: describe this rule.]
6. **`gates.mjs` removes `needs human` after a risky-path approval.** §10 says both "the human adds `approved`; the agent then merges" and "no `needs human`". The script removes `needs human` only when a valid `approved` is newer than the `needs human` label; a `needs human` set after the approval stays. On an issue, no script ever removes `needs human`. [§10: state who clears `needs human`.]
7. **Required CI checks come from the branch ruleset.** If the ruleset requires none, every check run on the head SHA must be green; commit statuses count only when a ruleset names them, so CodeRabbit is not a gate (T-25).
8. **A label move is add-then-remove with a rollback, not atomic.** GitHub has no safe atomic swap: replacing the whole label set would silently drop a label a human added in between.
9. **`labels.mjs move <number> <from> <to>`** takes the item number, which the card's signature omitted, and `none` for a plain add or remove. `in progress` moves only through `claim.mjs` and `blocked → ready` only through `unblock.mjs`. `labels.mjs sync-approved <pr>` is the command that drops a stale `approved`.
10. **Claims.** `claim` on an item whose only claim is stale is refused with `stale-claim`; the caller must `takeover`. A takeover supersedes the claim named in `prev`, so a heartbeat from the old holder answers `superseded`. An agent's own overdue claim is refreshed, not taken over.
11. **`needs input` is answered** when a human comment is newer than the last `labeled` event of `needs input`. The queue then offers the item with `inputAnswered: true`; the role removes the label with `labels.mjs move <n> needsInput none`, which checks the same condition.
12. **Queue.** Items opened by a login outside `humans` are skipped everywhere, drafts and fork heads are skipped for reviewers, and the product manager takes an `approved concept` only when a human applied that label. "Merged PRD PRs with unmaterialized stories" is left to SDD-07. The researcher and the bug hunter get a backpressure answer instead of an item.
13. **Redaction of env values has a 6-character minimum,** so `5432` or `false` do not blank out ordinary text. Even so, the literal rule of §11 has a side effect: if the runner's environment exports `POSTGRES_USER=supertool`, every "supertool" in a comment becomes `[REDACTED]`. [§11: restrict the rule to variables whose name contains `SECRET`, `PASSWORD`, `TOKEN` or `KEY`, or keep it and never export the Postgres variables in the runner's shell.]
14. **`gh` CLI, not `@octokit`** (the card allowed either): no new runtime dependency. `vitest` from the catalog is the only dependency of `@supertool/afk`.
15. **`.lintstagedrc.mjs` gained `--no-error-on-unmatched-pattern` for oxlint.** Without it, a commit that stages only files oxlint ignores (every `*.mjs`) fails the pre-commit hook with "No files found to lint".

## Follow-ups

- **Run prototype check 2 live** (above) and record the row; then set this card to `done`.
- **`scripts/afk/**` is not linted.** `.oxlintrc.json` ignores `**/*.mjs`, so only oxfmt covers these files. Decide whether to lint root scripts (DEP-02 or ARCH-02).
- ~~The framework's own files are not risky paths.~~ Resolved by T-58: `scripts/afk/**`, `afk.config.json`, `.claude/**` and `.github/**` are in `riskyPaths`.
- **One GitHub account (T-18) limits the actor check.** A label applied by an agent has the same actor as one applied by the owner. The guard against an agent approving is that no script adds a human-only label and that agents write labels only through scripts; SDD-03 must keep raw `gh` label writes out of the permission allowlist.
- **SDD-03: the runner refuses a role without `tickBudgetUsd`** (spec §5), and visual QA takes the machine lock `devserver` from `scripts/ops/machine-lock.mjs` (spec §12).
- **`notify.command` points at `scripts/afk/notify-macos.mjs`,** which does not exist until SDD-03 / SDD-10.
- **File-lock fallback** (`.afk/locks/claims/`) is not built; it is needed only if the live check misses its threshold.
- **The transition graph covers the label moves named in spec §3–§4.** Roles that need another move (for example dropping `in discovery` when the PRD PR opens) add it to `TRANSITION_LIST` with a test in their own card.
