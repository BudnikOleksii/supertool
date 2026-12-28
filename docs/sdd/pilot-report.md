# afk — report of the team-lead pilot

The report that the SDD-05 card asks for: what one story costs, how many fix rounds it needs, how often it stops for a human, and what to change. It covers the 15 stories from #104 to #187 (2026-12-21 to 2026-12-23). The findings in detail are in [the SDD-05 card](../modernization/tasks/SDD-05-team-lead-role.md); the checks and their thresholds are in [prototype-checks.md](prototype-checks.md).

All numbers come from `.afk/logs/*.jsonl`. The costs are what the CLI reports; it may under-report the 5.6 models (T-92).

## Result

- **All 15 stories reached a pull request, and all of them are merged.** The model did the work of every phase; nobody but the afk roles committed to a story branch, except for the owner's commit on #120 and merges of `main` by the orchestrator session.
- **One story costs 10.55 USD in the median, review included.** The most expensive one, #104, cost 18.50 USD, far below the 60 USD cap.
- **Quality is not the weak point; permissions are.** Only 3 of 15 stories needed a fix round after their PR was open, one round each. But 8 of 15 stopped for a human, 13 times in total. Twelve of the 13 stops were a denied command, and in nine of them the phase had already passed.
- **The pilot does not prove "without a human in the loop" yet.** `autoMerge` was off. The owner or the orchestrator session merged every PR and cleared every stop.

## Stories

| Story | PR | Paid team-lead ticks | Team lead USD | Reviewer USD | Total USD | Fix rounds | Stops |
|---|---|---|---|---|---|---|---|
| #104 lint `scripts/ops` (size M) | #113 | 6 | 17.49 | 1.01 | 18.50 | 0 | 0 |
| #111 trim user names | #120 | 7 | 10.45 | 1.74 | 12.19 | 1 | 1 |
| #123 reject a `null` first name | #133 | 9 | 9.98 | 1.93 | 11.91 | 0 | 1 |
| #135 i18n parity script | #137 | 11 | 11.33 | 2.36 | 13.69 | 1 | 2 |
| #138 CSV formula guard | #142 | 6 | 5.50 | 0.56 | 6.06 | 0 | 0 |
| #143 trend `dateFrom` | #144 | 8 | 7.98 | 0.73 | 8.71 | 0 | 0 |
| #145 reject `null` in optional fields | #148 | 6 | 7.05 | 1.07 | 8.12 | 0 | 0 |
| #149 API test hardening (size M) | #150 | 6 | 9.42 | 1.13 | 10.55 | 0 | 0 |
| #152 health answers 503 | #156 | 10 | 10.54 | 1.98 | 12.52 | 0 | 1 |
| #157 auth rate limit in production | #161 | 7 | 7.55 | 1.55 | 9.10 | 1 | 0 |
| #162 the better-auth pool survives | #166 | 11 | 11.05 | 1.12 | 12.17 | 0 | 3 |
| #168 `pnpm/setup` in CI | #172 | 6 | 6.75 | 0.99 | 7.74 | 0 | 1 |
| #176 no session cookie in the logs | #181 | 6 | 6.86 | 0.92 | 7.78 | 0 | 0 |
| #184 `57P01` in the API test suite | #186 | 7 | 7.64 | 1.40 | 9.04 | 0 | 1 |
| #187 no effect that sets state (UI) | #191 | 9 | 10.72 | 1.43 | 12.15 | 0 | 3 |
| **Median** | | 7 | 9.42 | | 10.55 | | |

A stop is a tick that ended with `AFK-NEXT: human` for a reason other than "every gate passed, ready for a human merge". One more reviewer tick (0.58 USD) was lost on a push at the wrong moment and belongs to no story.

## Phases

| Phase | Ticks | Median USD | Highest USD | Median minutes | Longest, minutes |
|---|---|---|---|---|---|
| claim | 26 | 0.26 | 0.52 | 0.7 | 1.6 |
| spec | 19 | 1.51 | 2.78 | 3.4 | 6.5 |
| spec-review | 19 | 1.13 | 1.39 | 1.5 | 2.6 |
| implement | 16 | 2.00 | 11.48 | 13.3 | 36.8 |
| review (local) | 18 | 1.57 | 2.74 | 7.5 | 18.0 |
| pr | 14 | 0.29 | 0.62 | 0.7 | 9.2 |
| fix | 3 | 1.49 | 1.92 | 10.1 | 10.7 |

- `gate`, the finish tick, a tick that waits for CI and an empty queue cost nothing: they start no model.
- The specification (spec and spec-review) costs more than the implementation: 51.3 USD against 42.6 USD in total. It pays for itself where it finds a wrong plan before the code exists, as in #143 and #162.
- **The daily cap of 150 USD was reached once, on 2026-12-22.** The team lead spent 94 USD of it on eleven stories and the code reviewer 57 USD, most of that on the pull requests of the orchestrator session and not on stories. The runner then does nothing and says so only as an idle tick, which looks like a fault.

## Why stories stopped

| Cause | Stops | Stories |
|---|---|---|
| Cleaning up scratch files, a container or a scratch server | 5 | #123, #135 (2), #162, #187 |
| A command that the guard cannot read (`eval`, a compound command) | 3 | #162, #184, #187 |
| A harmless command that matched a deny rule for reads in `.claude/settings.json`: in #187 a `cd` into `[locale]` matched `Read(**/.next/**)`, in #162 a path with `.turbo` matched `Read(.turbo/**)` | 2 | #162, #187 |
| A command that no role may run (`gh pr edit`, `gh run rerun`) | 2 | #111, #168 |
| A decision that only the owner can take | 1 | #152 |

- **A stop costs little money and much time.** The resume is one claim tick (0.26 USD), but the story waits until somebody looks. Unattended, each of these 12 denials would have ended the run.
- **The same cause came back.** `eval` stopped #184 and #187. The agents write it to run the gates with the placeholder environment of `ci.yml`, which the gates need in a worktree without `.env`, and `phase-rules.md` asks them to export those values.
- **In nine of the 12 cases the denied command did not matter for the result.** In the other three it did: the PR body of #111 needed an edit, #162 had no complete green test run, and #168 needed a second CI run.

## What the reviews found

- The code reviewer asked for changes on three of the 15 story PRs. #157 is typical: a test repeated the values of an enum, and the local review had missed it.
- Since #168 every review gives a status per item of the story. On the four reviews so far (#168, #176, #184, #187) nobody had to correct a status.
- The replay of four older PRs with this review format found two gaps that the first review had missed. They are stories 12 and 13 of the backlog.
- Every story left candidates for later work in its PR body. They reached the DEBT cards only because somebody copied them.

## After the first 15 stories

The next stories of the backlog, all on 2026-12-23. The tables and medians above do not include them.

| Story | PR | Paid team-lead ticks | Team lead USD | Reviewer USD | Total USD | Fix rounds | Stops |
|---|---|---|---|---|---|---|---|
| #193 effects of the shell (UI) | #197 | 7 | 10.28 | 1.11 | 11.39 | 0 | 1 |
| #198 no double spaces in `name` | #204 | 10 | 8.58 | 1.04 | 9.62 | 0 | 1 |
| #206 gaps of the i18n parity check | #211 | 13 | 9.80 | 0.86 | 10.66 | 0 | 3 |
| #207 a pool error without the client | #210 | 7 | 5.68 | 1.01 | 6.69 | 0 | 1 |
| #213 AI setup check in CI | #214 | 8 | 9.46 | 4.24 | 13.70 | 1 | 1 |

- **The local review caught a defect of behaviour that every gate had passed.** In #198 the first implementation changed how a stored full name is split, which the story did not ask for. The second `implement` round took it back.
- **#198 stopped because `main` was red.** The orchestrator session had merged four pull requests in a row without a check of the tree they make together. It now runs the gates on that tree before a merge.
- #193 and #207 stopped on the cleanup of scratch files, after the phase had passed.
- **#206 (i18n parity) stopped three times in its specification.** The first stop was a real question: the spec writer asked for an exception to a behaviour of the story. The orchestrator session gave no exception, because only the owner may loosen a story, and edited the issue to say the agreed behaviour in words. The other two were one denied side step, a `gh api graphql` query for the edit history of the issue. The review had reached `changes` both times, and T-94 records only a passing result, so its findings were lost and the review was paid for twice (1.96 USD). A hint in a comment of the orchestrator session does not reach a subagent. The rule is now in `phase-rules.md` (#208), and after it the story went from the spec review to its pull request without a stop.
- **#211 is the first pull request that the runner merged by itself** (`autoMerge`, #202): CI, the review, the gates and the merge took six minutes. The orchestrator session only started the ticks.
- **#213 (the AI setup check, PR #214) stopped for a decision of the owner, as designed.** The code reviewer found that some dead paths passed in silence, which the local review had accepted. The `fix` phase closed most of the gap. The rest cannot be told from the name of a branch or a lint rule, so it was recorded as a deviation from the story. The owner accepted it in one comment, the next review gave `pass` with 15 of 15 items `done`, and the runner merged the pull request.

## Prototype checks

| Check | Result |
|---|---|
| 1. Tick stability | **Not passed in full.** The longest series without a stop by a denied command is 48 model ticks (from the last resume of #135 to the first claim of #162; the stop of #152 inside it was a decision of the owner), with every model phase, Testcontainers runs and long subagents. But the check also asks for a visual-QA pass inside the series. The only story with visual QA so far, #187, did it twice, and both ticks ended with a denied side command. Passed later, on 2026-12-28, with another series ([prototype-checks.md](prototype-checks.md)) |
| 2. Claim reliability | Passed on 2026-12-20 |
| 3. Cost | **Passed.** Only two stories of size M existed, at 18.50 and 10.55 USD. The median of three cannot be higher than 18.50 USD, whatever a third one costs, so the threshold of 50 holds. The CI-wait tick costs 0 USD |

## Proposals

The owner finds them valid (2026-12-23). The order of work is in [SDD-12](../modernization/tasks/SDD-12-fewer-team-lead-stops.md). The first five and the last one change `scripts/afk/**`, `.claude/**` or `afk.config.json`, so each needs a pull request that the owner approves.

1. **A script that runs the gates with the placeholder environment**, so that no agent has to build that command. It removes the cause that stopped two stories.
2. **A denied side step after a passed phase is reported and does not stop the story**, when the phase result does not rest on it. It would have saved nine of the 13 stops. The denial itself stays, and the guard is not loosened.
3. **Another form of the deny rules for `.next` and `.turbo` in `.claude/settings.json`**, so that `[locale]` does not match them. Claude Code does the matching, not `guard-bash.mjs`, so it has to be tried out. Until then the instruction "do not `cd` into `[locale]`" helps.
4. **The runner says when the daily cap is reached**, instead of an idle tick.
5. **`storyUsd` goes from 60 to 30 USD.** That is still 1.6 times the most expensive story, and it stops a runaway earlier. But 30 is also `tickBudgetUsd` of the team lead, and a tick with an unknown cost is logged at that amount (T-94), so one such tick would stop the story. Lower the tick budget with it.
6. **`dailyUsd` stays at 150 USD.** The day it was reached had two orchestrator sessions and eleven stories.
7. **One team-lead instance** as long as workers of the orchestrator session use the same machine (the load numbers are in the SDD-05 card).
8. **A `changes` verdict survives a denied side step**, like a passing one: the status keeps the findings and the round, and the resume claim does not reset them. It removes the double review of #206.

Stage 2 (`autoMerge: true`) is on since #202; its conditions are in the [SDD-11 card](../modernization/tasks/SDD-11-story-items-auto-merge.md), part 11d.
