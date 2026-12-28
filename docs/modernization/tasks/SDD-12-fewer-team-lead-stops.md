---
id: SDD-12
title: Fewer stops of the team lead (proposals of the pilot report)
workstream: WS4
status: done
depends_on: [SDD-11]
touches: [.claude/skills/afk-team-lead/, .claude/skills/afk-preamble/, .claude/agents/afk-*.md, .claude/settings.json (owner only), scripts/afk/, scripts/ops/, package.json, afk.config.json, docs/sdd/spec.md, docs/modernization/decisions.md]
size: M
human_gate: true
---
## Goal
A story stops for a human only when a human has to decide something.

## Context
- [The pilot report](../../sdd/pilot-report.md), "Proposals": the numbers below are the numbers of that list. The owner finds them valid (2026-12-23).
- 12 of the 13 stops of the first 15 stories were a denied command. In nine of them the phase had already passed.
- Decision T-94: today only a passing result is recorded before such a stop, and the story still waits for a human.

## Scope
Three pull requests, in this order. Each touches `riskyPaths`, so each needs the owner's `approved`.

| Part | Proposals | What |
|---|---|---|
| 12a | 2, 8 | A denied **side step** no longer stops the story once the phase has returned its contract line, whether the result is a pass or `changes`. The status marker records the result, the round and the findings, and names the denied command; the story goes to its next phase. The pull request body lists every such command, so the reviewer and the owner see it. |
| 12b | 4, 5 | The log line of a tick names the daily cap when it is the reason for doing nothing (today only the desktop notification does). `storyUsd` goes from 60 to 30 and `tickBudgetUsd` of the team lead from 30 to 15: the most expensive tick so far cost 11.48 USD, and the next one 4.78. |
| 12c | 1, 3 | One script runs the gates with the placeholder environment of `ci.yml`. Another form of the `Read` deny rules for `.next` and `.turbo`; agents cannot edit `.claude/settings.json`, so the owner applies the tested lines. |

Proposals 6 (`dailyUsd` stays at 150) and 7 (one team-lead instance) keep what is there today: no work.

**What 12a does not change:**
- The guard and the deny rules stay as they are. No agent retries a denied command or looks for another route.
- A denied command that the phase needs (a gate, a push, the pull request) still stops the story.
- No contract line means that the phase is not finished, so it stops as well.

## Acceptance criteria
- 12a: tests or a replay for four cases: a pass with a denied side step, `changes` with a denied side step, a denied gate, and no contract line. The first two go on, the last two stop.
- 12a: a decision in `docs/modernization/decisions.md` that amends T-94, and the same rule in `docs/sdd/spec.md`.
- 12b: a runner test for the message, and the config test with the new numbers.
- 12b: a decision in `docs/modernization/decisions.md` that changes the numbers of T-64, and the same numbers in `docs/sdd/spec.md` §5.
- 12c: an agent runs the gates in a worktree without `.env` through the script and without `eval`.
- The next five stories have no stop that is only a denied side step.
- Prototype check 1 is repeated on those stories: the orchestrator session adds a row to [prototype-checks.md](../../sdd/prototype-checks.md). The check passes only when a story with visual QA is inside the series, so the first UI story after 12a must be one of them.

## Outcome

### The next five stories (2026-12-24)

| Story | Ticks | Team lead, USD | Review, USD | Stops by a denied side step | Denied side steps | Result |
|---|---|---|---|---|---|---|
| #223 (15) | 6 | 4.16 | 0.86 | 0 | 0 | merged, PR #224 |
| #225 (16, UI) | 6 | 7.12 | 1.27 | 0 | 1, in `review` | merged, PR #226 |
| #227 (17) | 6 | 5.29 | 0.97 | 0 | 1, in `implement` | merged, PR #228 |
| #230 (18, UI) | 9 | 9.48 | 2.82 | 0 (one other stop, in `fix`) | 1, in `review` | merged, PR #231, after the owner accepted a deviation from `A2` and one fix round |
| #232 (19) | 8 | 6.53 | 0.75 | 0 | 0 | merged, PR #233 |

- The criterion holds: 32 ticks in a row, three denied side steps, and every story went on to its next phase. Before 12a each of the three would have stopped its story. The one stop, in the `fix` round of #230 after those 32 ticks, was not a side step: the command it needed was denied (the last point).
- Two of the three denied commands listed `.next/BUILD_ID` (`ls` with a path in `.next`). The rule `Read(**/.next)` of 12c denies that on purpose. The third ended a process that the agent had started itself.
- Prototype check 1 has its row in [prototype-checks.md](../../sdd/prototype-checks.md). It was not passed by the stories of this card: the 32 ticks held no `fix` phase, and the first `fix` after them stopped. It passed on 2026-12-28 with a later series.
- #230 first waited for the owner because of a requirement and not because of a tool: the kind of stop this card wants to keep.
- The `fix` round of #230 (1.73 USD) then stopped with `needs human`. The agent had overwritten two committed style files with those of `main`, to see its new tests fail, and the guard denied the `git checkout` of paths that was to bring them back. The work was finished and committed; the orchestrator session compared the two files with `main`, set them aside and pushed. The cause is row 23 of [DEBT-07](DEBT-07-tooling-gates-config.md).

### 12b (2026-12-23, T-64)
A runner that the daily cap stops appends one log line, for example `AFK-NEXT: stop today's cost 150.00 USD reached budgets.dailyUsd 150`, with cost 0 and no item. Before, the log ended with the last real tick. `storyUsd` is 30 and the `tickBudgetUsd` of the team lead is 15. By the logs, the team-lead ticks of the most expensive story cost 17.49 USD, and the most expensive tick 11.48.

### 12a (2026-12-23, T-125)
The rule is section 13 of `.claude/skills/afk-team-lead/SKILL.md`, with its counterpart for the subagents in `phase-rules.md`.

Replay: the team-lead model (`claude-sonnet-5-6`, no tools) got the skill files and a made-up report of a subagent, and answered what it does next. The new text ran three times per case, the text of `main` once.

| Case | New text | Text before |
|---|---|---|
| `VERDICT: pass`, a cleanup denied | goes on to the next phase (3 of 3) | recorded the phase, then stopped |
| `VERDICT: changes`, an extra look denied | goes on to `spec` with `round=2` and the findings (3 of 3) | stopped, wrote no status |
| `RESULT: fail`, the test gate denied | stops (3 of 3) | stopped |
| no contract line | stops (3 of 3) | stopped |
| `VERDICT: pass` that rests on a denied test gate | stops, writes no status (3 of 3) | stopped, but recorded the pass |

The replay shows how the model reads the rule. It ran no tick and wrote nothing to GitHub, so the five stories of the last criteria are still the proof.

### 12c (2026-12-23, T-126)
**The gate script.** `pnpm gates` (`scripts/ops/run-gates.mjs`). An unattended agent (`claude-sonnet-5-6`, permission mode `auto`) ran it in a worktree without `.env`: one Bash call, 10 of 10 gates green, no denied command, about 90 seconds.

**The deny rules.** After a `cd` into a path with glob characters, such as `[locale]`, Claude Code does not know the directory. A rule that ends with `/**` then matches every file name. The same rule without `/**` does not, and it still protects the whole directory. Tried with Claude Code 2.1.357 in a throwaway directory with the full deny list:

| Command | Rules with `/**` | Without |
|---|---|---|
| `cd '…/[locale]/…' && cat page.tsx`, and with `\[locale\]` | denied | runs |
| `cat` or `grep` in `.next`, `.turbo`, `.idea`, `.vscode`, also after a `cd` and in a nested worktree | denied | denied |
| `cat .env`, `apps/api/.env`, and `.env` after a `cd` into `[locale]` | denied | denied |
| the Read tool on a file in `.next` or `.turbo` | denied | denied |

An anchored form (`Read(/apps/*/.next/**)`) does not help. All four rules have to change: with only `.next` and `.turbo` changed, `.idea/**` denies the same `cd`. `ls .turbo` stays denied, as the rule says; since 12a that no longer stops a finished phase.

The owner changed these lines of `.claude/settings.json` on 2026-12-23:

- in `deny`: `Read(**/.next/**)` → `Read(**/.next)`, `Read(.idea/**)` → `Read(.idea)`, `Read(.turbo/**)` → `Read(.turbo)`, `Read(.vscode/**)` → `Read(.vscode)`;
- in `allow`: `Bash(pnpm gates)` and `Bash(pnpm gates *)` are new.

### The owner's comments (2026-12-24, T-127)

Added by the owner after the three parts: a comment the owner leaves is always carried out. It wins over the body of the story, and the owner's comments on the pull request of a story are items of the story, also when they come after a `pass`.
