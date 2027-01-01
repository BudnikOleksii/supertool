# Automation backlog

Ideas for the afk setup, collected on 2026-12-22 from public workshop material (sources at the end) and checked against [spec.md](spec.md), the code and the pilot logs. Updated on 2026-12-24 with the numbers of the first 25 stories and the owner's answers. This is a list of candidates, not a contract: an item becomes real through a card, a story or an entry in [decisions.md](../modernization/decisions.md). "Agreed" below means that the owner said yes on 2026-12-24; the pull request that builds the item records the decision. An open item with an issue number is specified in that issue; this list keeps the reason. #258 to #263 never get `ready`, because they change what runs the team lead. The numbers of the items stay, also when an item moves.

## Direction (owner, 2026-12-22)

- **Less owner involvement, not more.** Automate everything that can be automated.
- supertool is a test app for now, so the cost of a mistake is small. Speed of iteration matters more than a manual check.
- Risk is lowered by strong automatic gates and by the architecture, not by more approvals.

A new idea is judged by this: does it remove a manual step, or make a gate strong enough to remove one?

## Next: stronger gates

| # | Idea | Why | Where |
|---|---|---|---|
| 1 | **Done (#164, T-120).** The code reviewer gives every behaviour, acceptance criterion and owner comment a status with evidence, and a script computes the verdict. | "Spec match" was one table row, so a missing criterion was easy to overlook. This is the gate that replaces the owner's reading of a PR. | [spec.md](spec.md) §3.4 |
| 2 | The two reviewer subagents lose the `Agent` tool. In the same pull request `spec-review` starts to check that every behaviour has a planned test the code reviewer accepts; a layout needs a browser test. | `Edit` and `Write` are denied to them, but a subagent they start could write. `Bash` can still write, so this narrows the gap and does not close it. The second part comes from #230: three layout behaviours were planned with visual QA alone, passed two reviews and then blocked the pull request as `unclear` (#231). | #259 |
| 3 | A report per story: cost, tokens, time, fix rounds, each `needs human` with its reason. | Shows which manual steps are left and what they cost. The runner already gets the denied commands (`permission_denials`) and drops them, although 16 of the 20 stops since 2026-12-22 were denied commands. | AI-10 (#238) |
| 4 | Evals for the code reviewer. The first cases exist: the replay table of the [SDD-11 card](../modernization/tasks/SDD-11-story-items-auto-merge.md) holds past PRs with the expected verdict, and two more were tried on 2026-12-24: #204 at `fb12c328` (a regression outside the scope of the story) and #228 at `75533352` (a clean PR where the right answer is "nothing"), each right in 4 of 4 runs. Still missing: a script that runs and grades the cases, and a free check in CI that the recorded run fits the current skill, cases and model. A suite that was not run is never green. | The reviewer is the main gate once nobody reads the PR, and its skill changed 15 times from 2026-12-20 to 2026-12-24. Item 10 waits for this one. | #260, after #258 |
| 8 | A tick starts isolated: only the settings and MCP servers of the project, nothing from the personal setup of the machine's owner. | A tick reads untrusted text of a public repository and nobody watches it, so it must reach nothing it does not need. A personal setting must not change how a role works either. Two replays of the code reviewer with the flags gave the same verdicts, and the bash guard still worked; the phases of the team lead were not tried yet. | #258 |

## Next: fewer manual steps

Each of these changes a decision, so each needs one yes from the owner, once.

| # | Idea | What it removes | Condition |
|---|---|---|---|
| 5 | **Done (#202).** `autoMerge: true`, stage 2 of T-64. | The merge step of every story outside the risky paths. | Met. |
| 6 | **Agreed (#263).** Take the generated client out of `riskyPaths`: `packages/adapters/backend-api/src/generated/**` and `**/api-contract/**` (since ARCH-05). | The approval of PRs like #133 and #156, where the generated client was the only risky path. Six of 25 stories needed an approval at all. | None: the `client-drift` job already proves that the client matches the API. |
| 9 | **Agreed (#261).** The loop runs all the time, at night too, without an interactive session that starts each tick. | Starting, watching and resuming ticks by hand. Today every tick is started with `--once`. | Item 8 first. The runner gets a lock per role and instance, and takes its code from `origin/main` before each tick, so a merge needs no restart. The caps stay: 30 USD per story, 150 USD per day. |
| 10 | **Agreed as a trial on 8 stories (#262).** A story with `UI: no` skips the local `review` and goes from `implement` to `pr`. | One of two reviews by the same model, and 6 of the 20 stops, which came in this phase (all before SDD-12). In 25 stories it found one real must-fix (#198), and the code reviewer finds the same defect in 7 of 7 replays. | Item 4 is green. The phase comes back when 3 of the 8 stories need a fix round for a defect that is visible in the diff. UI stories keep the review, because it does the visual QA. |

## The review app: Docket

The review tool the owner asked for on 2026-12-22 has its own public repository since 2026-12-24: [docket](https://github.com/BudnikOleksii/docket). It is no part of supertool. On that day it held the documents and a skeleton built by hand; afk builds the product, story by story. The current state is in its [plan](https://github.com/BudnikOleksii/docket/blob/main/docs/bootstrap-plan.md) and its issues, not here.

The questions this section asked before, with the answers of its [brief](https://github.com/BudnikOleksii/docket/blob/main/docs/brief.md):

1. **The problem.** The owner no longer reads every pull request, so questions are merged without an answer, an approval covers far more than its reason, and nobody looks at what was merged automatically. The first version is a queue, "waits for you" and "merged without you", with a page per pull request.
2. **Its place.** A repository of its own, neither a tool app on the shared shell nor a part of afk. The main goal is to test whether the afk setup can build an app from an empty repository; a useful tool comes second.
3. **Its link to afk.** It reads GitHub, with the hidden `afk-data` of the review comments (#164), and writes only what the owner decides: `approved`, a comment, an issue. It runs no review, merges nothing and shows no costs, so the report per story (item 3) stays here.
4. **Timing.** It does not wait for ARCH-10.

What it means for this list: `scripts/afk` must stay the same in both repositories, so items 8 and 9 and the script of item 4 go to Docket as well. The eval cases do not, because they are pull requests of supertool. The skills and agents of afk are edited in Docket by hand until they hold no values of one project, so items 2 and 10 have to be repeated there.

## Parked

**The other guard rails.** Most of this item is done. `.husky/**`, the bash guard and four more scripts are risky paths, and so is a change of a root `package.json` script that CI runs (T-58). CI fails when an architecture limit grows (#218).

- Still outside the list: the rest of `scripts/ops/**`, `packages/lint-config/**`, `.oxlintrc.json`, `turbo.json` and the scripts of the workspace packages. The code reviewer treats a weakened guard there as a must-fix.
- A deleted test is seen only by the code reviewer. A blocking check does not fit: since 2026-12-21 a test title vanished in about 25 pull requests, most of them moves and renames. A list of the vanished titles that the reviewer has to account for would fit.
- Come back to the rest when the app holds real data, or when a weakened gate reaches `main`.

**11. A change of `.claude/skills/afk-*` or `.claude/agents/afk-*` merges without `approved`.** Parked by the owner on 2026-12-24: it frees too little. Of the 40 pull requests with `approved`, only 3 changed nothing risky except these files; 13 more changed them together with scripts, settings or CI and would still wait.

- The evals of item 4 measure only the code reviewer, so they do not show that a change of the team lead is safe.
- Come back to it when the evals were green on five skill changes in a row, and count again how many pull requests it would free.

**A technical limit on the `approved` label.** Agents and the owner share one GitHub account (T-18), and the gate checks the login, so "human only" is a rule and not a barrier. A separate bot account would close it. Come back to it together with the other guard rails.

**Later:** a review by another model (the follow-up of SDD-06), an audit of the living specs against the code (SDD-09, SDD-10), role memory (SDD-10), a "stuck" exit from the fix loop (none of the 25 stories needed a second fix round after its PR).

## Not taken

| Idea | Reason |
|---|---|
| Base commit recorded at the start of a story | Every story has its own branch from `main`. |
| A `decisions.md` per change and a PR brief | `design.md`, the PR body and its deviation checklist cover it. |
| A tag around untrusted text | Scripts already check marker and author; the agent reads comments itself through `gh`, so a script cannot wrap them. |
| Protection against a false green in the gate scripts | CI runs the checks again on the head SHA. |
| 7. Skip `spec-review` for stories with `No behaviour change` | It saves about 1 USD and 1.5 minutes and no manual step. In ten such stories the phase found a must-fix in one: in #206 the plan contradicted two items of the story. |

## Numbers behind this list

From the runner logs, 2026-12-22 to 2026-12-24, all on the models of T-89 and T-92. The last group has only five stories, most of them small, so it shows a direction and not the effect of SDD-12. Cost is the median.

| | Before SDD-12 | After SDD-12 |
|---|---|---|
| Stories | 18 | 5 |
| Team lead, per story | 9.00 USD | 6.53 USD |
| With the code reviewer | 10.09 USD | 7.28 USD |
| Stops with `needs human` | 19, in 12 stories | 1 |

| Phase | Before: cost, share of the team lead, minutes | After: cost, share of the team lead, minutes |
|---|---|---|
| `spec` | 1.42 USD, 22 %, 3.3 | 1.24 USD, 21 %, 1.9 |
| `spec-review` | 1.12 USD, 18 %, 1.5 | 1.02 USD, 18 %, 1.1 |
| `implement` | 1.74 USD, 26 %, 12.5 | 1.50 USD, 24 %, 8.5 |
| `review` | 1.51 USD, 22 %, 7.1 | 1.16 USD, 22 %, 2.9 |

What the checks found in all 25 stories (two of them ran on the older models): `spec-review` a must-fix in 5, the local `review` a real one in 1, the code reviewer in 5. Only one finding was reported twice (#137).

## Sources

- [Jarvis](https://github.com/burnjohn/jarvis-agent)
- [evals-workshop](https://github.com/burnjohn/evals-workshop)
- [AI code review talk](https://burnjohn.github.io/ai-code-reviewer-workshop/talk/)
