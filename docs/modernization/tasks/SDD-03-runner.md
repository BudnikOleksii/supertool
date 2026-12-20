---
id: SDD-03
title: afk-loop runner — claude -p per tick, AFK-NEXT, backoff, kill switch, budget, logs
workstream: WS4
status: done
depends_on: [SDD-02]
touches: [scripts/afk/afk-loop.mjs, scripts/afk/afk-next.mjs, scripts/afk/run-log.mjs, scripts/afk/notify-macos.mjs, scripts/afk/gh.mjs, scripts/afk/testing/fake-gh.mjs, .claude/skills/afk-code-reviewer/ (stub), package.json, docs/sdd/prototype-checks.md]
size: M
human_gate: false
---
## Goal
Run any role autonomously with a clean context on every tick, in parallel instances, safely.

## Context
- Notion page "4. Рантайм і запуск" (summarized in ws4)
- Claude Code docs: headless `claude -p`, `--permission-mode auto`, `--max-budget-usd`, scheduled tasks and `/loop`. Check the current flags with the claude-code-guide agent or the docs.

## Scope
- **Command.** `pnpm afk:loop <role> [--instance N] [--once]`.
- **Each tick:**
  1. Check `.afk/STOP`.
  2. Ensure the instance's worktree exists: `.claude/worktrees/afk-<role>-<N>`, based on `origin/main`.
  3. Run `queue.mjs`. An empty queue backs off without starting a model. The team lead's `gate` and `merge` phases are executed by the runner through `gates.mjs`, `gh pr merge --squash --match-head-commit` and `unblock.mjs`, also without a model (T-36, T-38).
  4. Otherwise run `claude -p "/afk-<role> <agent-id>" --output-format json …` in it, with the model configured for the phase.
  5. Parse the last `AFK-NEXT:` line, then act on it:
     - `continue`: run the next tick now;
     - `wait N`: sleep N seconds;
     - `idle`: back off 5 → 10 → 20 → 30 min;
     - `human`: call the `notify.command` hook from config (a macOS notification in v1, T-34), then idle;
     - `stop`: notify and exit.
  6. Three broken ticks in a row (no directive, or a crash) stop the runner.
- **Cost and logs.** A per-tick budget cap, a per-story cap and a daily cap across all runners; reaching the daily cap notifies and exits (T-37). Log cost and duration from the JSON result to `.afk/logs/<role>-<N>.jsonl`.
- **Dev-server lock.** The machine lock `devserver` of `scripts/ops/machine-lock.mjs` for visual QA, because auth is pinned to `:3000` (spec §12 as amended in PR #71; it replaces `.afk/locks/devserver`).
- **Prototype checks 1 and 3.** Thresholds are in `docs/sdd/prototype-checks.md`: 10 consecutive clean ticks covering every model-driven phase; idle and CI-wait ticks cost 0 USD. Record the results there.

## Acceptance criteria
- `pnpm afk:loop code-reviewer --once` works against a real PR in this repo. (Code reviewer can be a stub until SDD-06.)
- The kill switch stops all instances before their next tick.
- Two instances of one role use separate worktrees.

## Outcome (2026-12-20)

**Status is `review`, not `done`:** the runner and its tests are complete, but the acceptance run against a real PR, the kill-switch run and prototype checks 1 and 3 start `claude -p` (money) or need the owner's approval, so they are left to the owner (below). Prototype check 1 also needs the team-lead role skill, which is SDD-05.

- `pnpm afk:loop <role> [--instance N] [--once] [--dry-run]` → `scripts/afk/afk-loop.mjs`. Helpers: `afk-next.mjs` (directive parser), `run-log.mjs` (JSONL log and cost sums), `notify-macos.mjs` (the `notify.command` hook). `gh.mjs` gained `listOpenPulls`, `mergePull` (`gh pr merge <n> --squash --match-head-commit <sha>`) and `closeIssue`; the fake `gh` mirrors them.
- **Per tick:** `.afk/STOP` → daily cap (sum of today's UTC `costUsd` over every `.afk/logs/*.jsonl`; notify and exit) → instance worktree `.claude/worktrees/afk-<role>-<N>` (`git fetch origin main`, `git worktree add --detach … origin/main` when missing) → `getQueue` (the same code `queue.mjs` runs) → empty queue: idle, no model → held item in `gate`/`merge`: script only → per-story cap (sum of logged ticks for the item; at the cap: `needs human` through `moveLabel`, claim released, `human`) → `claude -p`.
- **Loop:** `continue` runs now; `wait N` sleeps N s (capped at 3600); `idle` walks `backoffMinutes` (5 → 10 → 20 → 30, then stays at 30); `human` notifies (once per distinct reason in a row), then idles; `stop` notifies and exits 3. A broken tick (no JSON, `is_error`, no valid `AFK-NEXT:` line, timeout of 2 h, or a crash) backs off like `idle`; three in a row notify and exit 1. Sleeps are cut into 60 s steps that check `.afk/STOP`, so the kill switch stops every runner within a minute and before its next tick. `.afk/` (STOP and logs) is anchored at the main checkout (parent of the git common dir), so all runners share one kill switch and one daily sum whichever worktree started them.
- **Gate phase (no model):** finds the story's PR as the single open same-repo PR whose head is `TOOLS-<issue>/…`; heartbeats the claim when it is older than `heartbeatMinutes`; runs `evaluateGates`. Pass → `status phase=merge`, `continue`. Pending on CI or the reviewer → `wait 180`. Pending on a human (risky path, `needs human`) → `human`. Fail of `open`/`author` → `stop`. Other fails → `status phase=fix round=<n+1>`; beyond `retries.fixRounds` → `needs human`, release, `human`. No PR, or several → `stop`.
- **Merge phase (no model):** re-runs the gates (not passing → `status phase=gate`), `gh pr merge --squash --match-head-commit <gated head SHA>`, closes the story if GitHub did not, `unblockStories`, releases the claim, `git worktree remove` of the instance worktree (re-created from `origin/main` on the next tick).
- **Dev-server lock:** a model tick of the `review` phase (team lead, bug fixer) runs while the runner holds the machine lock `devserver` (`acquireLock` from `scripts/ops/machine-lock.mjs`, 60 s wait, then `wait 60`). Released in `finally`.
- **Role refusal:** a role without `tickBudgetUsd` exits 2 with `no-tick-budget` before doing anything (today only `team-lead` and `code-reviewer` can run).
- **Log line** (`.afk/logs/<role>-<N>.jsonl`): `at, role, instance, agent, item, phase, model, costUsd, durationMs, directive`, plus `broken`, `exitCode`, `subtype`, `sessionId`, `stderrTail`, `gates`, `merge` when present.
- **Code-reviewer stub:** `.claude/skills/afk-code-reviewer/SKILL.md` reads the queue, prints the PR it would review and returns `AFK-NEXT: idle`; it posts nothing. SDD-06 replaces it.

### Claude CLI flags (verified 2026-12-20)

`claude -p "/afk-<role> <agent-id>" --output-format json --permission-mode auto --permission-prompts none --model <model> --max-budget-usd <tickBudgetUsd>`, cwd = the instance worktree.

- Local `claude --help` (Claude Code 2.1.347) lists every flag above; the choices of `--permission-mode` include `auto`, and `--permission-prompts` takes `host` or `none`.
- Docs: [CLI reference](https://code.claude.com/docs/en/cli-reference.md) (`-p`, `--model`, `--max-budget-usd` "print mode only", stops once the estimated spend reaches the amount and may pass it by up to one response); [headless](https://code.claude.com/docs/en/headless.md) (`--output-format json`; result fields `result`, `is_error`, `subtype`, `total_cost_usd`, `session_id`; `--permission-mode auto --permission-prompts none` as the recipe for unattended runs, so a prompt is denied instead of hanging; "start the prompt with `/skill-name`" runs a project skill; exit 0 on success, non-zero on failure); [permission modes](https://code.claude.com/docs/en/permission-modes.md) (`auto`: a classifier reviews actions); [agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop.md) (subtypes `success`, `error_during_execution`, `error_max_turns`, `error_max_budget_usd`).
- Not documented for the CLI: `duration_ms` in the `-p` JSON (the SDK result has it; the runner falls back to its own wall-clock time), and the exit code when the budget cap is hit. The runner therefore never trusts the exit code alone: it parses the JSON and treats `is_error: true` as a broken tick.

### Dry run (read-only against GitHub, 2026-12-20)

`pnpm afk:loop code-reviewer --dry-run` reads the queue with a dry-run `gh` (no writes), creates no worktree, writes no log and spawns nothing:

```json
{
  "agent": "code-reviewer-1",
  "worktree": { "path": "<main checkout>/.claude/worktrees/afk-code-reviewer-1", "created": false,
    "plannedCommandList": [["git", "fetch", "origin", "main"],
      ["git", "worktree", "add", "--detach", "<main checkout>/.claude/worktrees/afk-code-reviewer-1", "origin/main"]] },
  "queue": { "item": { "number": 71, "type": "pull", "held": false, "headSha": "fdb288aadf503e5c86534149cdd093c6147f6acf" }, "skippedList": [] },
  "modelCommand": { "model": "claude-opus-5-5",
    "command": ["claude", "-p", "/afk-code-reviewer code-reviewer-1", "--output-format", "json", "--permission-mode", "auto",
      "--permission-prompts", "none", "--model", "claude-opus-5-5", "--max-budget-usd", "5"],
    "cwd": "<main checkout>/.claude/worktrees/afk-code-reviewer-1", "devServerLock": false },
  "dryRun": true, "plannedCallList": []
}
```

`pnpm afk:loop team-lead --dry-run` answered `item: null` → `AFK-NEXT: idle` (no model). `pnpm afk:loop researcher --once` exits 2 with `no-tick-budget`.

### How to run the live checks (needs the owner)

Run them **after this PR is merged**: the instance worktree is created from `origin/main`, so the runner and the code-reviewer stub must be on `main`. Each `claude -p` tick costs money (at most `tickBudgetUsd`). Start from the main checkout with `pnpm install` done.

1. **Acceptance — one code-reviewer tick against a real PR.** `pnpm afk:loop code-reviewer --dry-run` shows the PR the queue picks (an open, non-draft PR by a login in `humans`, without a code-reviewer verdict for its head SHA). Then `pnpm afk:loop code-reviewer --once`. Expect: `.claude/worktrees/afk-code-reviewer-1` is created from `origin/main`; one Opus tick at ≤ 5 USD; the stub prints `Would review PR #…`; exit 0 with `reason: once`; one line in `.afk/logs/code-reviewer-1.jsonl` with `costUsd`, `durationMs` and `directive: "AFK-NEXT: idle"`. Nothing is posted to GitHub. If the line has `broken`, its `stderrTail`/`subtype` say why (for example a denied permission).
2. **Kill switch.** `mkdir -p .afk && touch .afk/STOP`, then `pnpm afk:loop code-reviewer` exits 0 at once with `reason: kill-switch, tickCount: 0`. With a runner already sleeping in another terminal, `touch .afk/STOP` makes it exit within 60 s. `rm .afk/STOP` afterwards.
3. **Prototype check 3, idle tick.** With no `ready` story, `pnpm afk:loop team-lead --once` logs a tick with `costUsd: 0` and `AFK-NEXT: idle` in `.afk/logs/team-lead-1.jsonl`. The CI-wait tick (a held story in phase `gate` with pending CI → `wait 180`, `costUsd: 0`) first happens in the SDD-05 pilot; both are script-only by construction and covered by unit tests. Record the row in `docs/sdd/prototype-checks.md`.
4. **Prototype check 1** needs `/afk-team-lead` (SDD-05). Run it there: 10 consecutive `pnpm afk:loop team-lead --once` ticks against real stories that together cover every model-driven phase, and count permission stops, hangs and invalid directives from the log lines (`broken` field).
5. **Clean up.** `git worktree remove .claude/worktrees/afk-code-reviewer-1` (and `afk-team-lead-1`).

### Live check results (2026-12-21)

- **Kill switch: pass.** With `.afk/STOP` present, `afk-loop code-reviewer` and `afk-loop team-lead` both exited 0 at once with `reason: kill-switch, tickCount: 0`; no worktree was created and no log line written. The "runner already sleeping" variant was not run live (unit tests cover the 60 s steps).
- **Prototype check 3, idle tick: pass.** `afk-loop team-lead --once` with no `ready` story created `.claude/worktrees/afk-team-lead-1` from `origin/main`, started no model and logged `costUsd: 0`, `durationMs: 3955`, `directive: "AFK-NEXT: idle"`, `reason: once`. The row is in `docs/sdd/prototype-checks.md`. The worktree was removed afterwards.
- **Acceptance tick of the code reviewer: pass.** While every open PR was a Dependabot PR, the queue skipped them as `untrusted-author` and `--once` idled without a model (`costUsd: 0`, 3.5 s). With PR #93 open (author in `humans`), `afk-loop code-reviewer --once` created `.claude/worktrees/afk-code-reviewer-1` from `origin/main`, ran one `claude-opus-5-5` tick on item 93 and exited 0 with `reason: once`. Log line: `costUsd: 0.420901`, `durationMs: 10824`, `subtype: "success"`, `directive: "AFK-NEXT: idle"`, no `broken` field. Nothing was posted to the PR (no comments, reviews or labels). The worktree was removed afterwards.
- **Separate worktrees per instance: not run live.** `afk.config.json` allows one instance of every role, so `--instance 2` is refused with a usage error ("exceeds the 1 configured instance(s)"). The worktree path contains the instance number (`afk-<role>-<N>`), which the unit tests cover; a live two-instance run waits until a role is configured with two instances.
- Still open and owned by SDD-05: prototype check 1 and the CI-wait row of check 3.

### Contracts the role skills must follow (for SDD-05 and SDD-06)

- The story's PR head branch is `TOOLS-<issue>/<slug>`; the runner finds the PR by that prefix and stops if there is none or several.
- The `fix` phase keeps the `round` it was given when it hands back to `gate` (`status phase=gate round=<n>`); the runner counts fix rounds from it.
- The `review` phase must not `git push`: the runner holds the `devserver` lock during that tick, and the pre-push e2e run waits for the same lock (it would time out after 30 min).
- The instance worktree has no `node_modules`; a phase that runs gates installs first (`pnpm install`).

## Verification (2026-12-20)

`pnpm --filter @supertool/afk test` (17 files, 348 tests after merging main), `pnpm test --force`, `pnpm lint`, `pnpm type-check --force`, `pnpm fmt:check`.

## Follow-ups

- **Owner:** the live checks above; then set this card to `done` and fill the check 3 idle row.
- **SDD-05:** prototype check 1; the CI-wait row of check 3; follow the contracts above.
- **`afk-preamble` says "If `.afk/STOP` exists, do nothing"**, but a tick runs inside `.claude/worktrees/afk-<role>-<N>`, where the relative `.afk/STOP` is not the main checkout's. The runner checks the right file before every tick; the preamble line should point at the main checkout (`$(git rev-parse --git-common-dir)/../.afk/STOP`) — SDD-05 (`.claude/**`).
- **Story cap counts only ticks logged for the story number.** Code-reviewer ticks on the story's PR are logged under the PR number and are not added. Decide in SDD-05/SDD-06 whether the PR's cost should count.
- **Constants not in config:** gate poll 180 s, tick timeout 2 h, dev-server lock wait 60 s, `wait` cap 3600 s, daily cap on the UTC day. Move them to `afk.config.json` if the pilot needs to tune them.
- **Merge removes the instance worktree but not its local branch** `TOOLS-<issue>/…`; a periodic `git branch -D` of merged branches is left to the human or a later card.
