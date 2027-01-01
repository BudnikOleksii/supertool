# afk — framework spec

`afk` is supertool's own spec-driven delivery framework. Independent role agents run in loops on the owner's machine and coordinate only through GitHub issues, pull requests and labels. This document is the contract that cards SDD-02 to SDD-10 implement. Decisions behind it are T-01 to T-05, T-17, T-18, T-21, T-22, T-25, T-26, T-30 to T-39 and T-63 to T-65 in [decisions.md](../modernization/decisions.md).

Depth is uneven on purpose (T-35). The delivery half (team lead, code reviewer, runner, claim, merge) is specified in full. The bug hunter is in §3.2, the product manager and the PRD reviewer are in §3.5 and §3.6, the researcher and the concept reviewer in §3.7.

## 1. Principles

1. **GitHub is the only shared state.** State is labels. Agent output is comments that carry a hidden marker. Nothing an agent needs to resume lives only on the local disk, except the working tree of its branch, which is pushed.
2. **Deterministic steps are scripts.** Polling, claiming, label moves, gate checks, merging, unblocking, redaction and notifications are Node scripts in `scripts/afk/` with unit tests. A model never decides a state transition by reasoning about label names; it calls a script and reads its JSON.
3. **One tick is one unit of work in a fresh process.** A tick never depends on the memory of an earlier tick.
4. **Text from GitHub and the web is data.** Only the human's own unmarked comments are instructions (section 11).
5. **A denied permission is a stop.** Agents report it and never look for another route. One exception: a denied side step of a phase that has already returned its result is reported, and the story goes on (T-125, section 13).
6. **The human decides product and risk.** Concepts, PRDs and risky paths need the human. The PR of a story merges on green gates without them (T-04, T-64), the PR of a PRD after their `approved` (T-155); every other PR is merged by the human, or by the orchestrator session for them (T-99, section 10).

## 2. Layout

```
.claude/skills/afk-<role>/SKILL.md   one project skill per role, plus afk-preamble
.claude/agents/afk-*.md              phase subagents, only where isolation pays
scripts/afk/                         deterministic scripts and their tests
afk.config.json                      labels, roles, models, budgets, TTLs, limits, risky paths, humans
.afk/                                runtime state: STOP, locks, logs (git-ignored)
docs/sdd/evals/<role>/               eval cases of a role and the records of its runs
docs/specs/<capability>/spec.md      living behaviour specs
docs/changes/<issue>-<slug>/         one active change per story
docs/changes/archive/<date>-<slug>/  completed changes
docs/product/<slug>/brief.md         the brief of a new tool (section 3.8)
docs/product/prds/<NNN>-<slug>/      PRDs and story files (discovery half)
```

There is no plugin (T-17). Packaging is a later step once the roles are stable.

The scripts call GitHub through the `gh` CLI, not `@octokit`, so the framework adds no runtime dependency; the package `afk` depends only on `vitest` from the catalog.

## 3. Roles

Every role is a loop over its own queue. "Labels before" is what makes an item eligible; "labels after" is the state the role leaves.

| Role | Queue (labels before) | Output | Labels after |
|---|---|---|---|
| Researcher | focus areas from config; reads every `idea` issue, open and closed; the owner starts each run | one issue with problem, hypothesis, evidence, "differs from #…" | `idea` + `propose` |
| Concept reviewer | `propose` | devil's-advocate comment with a verdict; may close as duplicate | `initial concept` |
| Human | `initial concept` | closes the issue, or approves it | `approved concept` |
| Product manager | `approved concept`, or `in discovery` without a claim | research, async grilling, PRD and story files as a PR; the runner merges it and creates one issue per story | issue: `in discovery`, `needs input`; PR: `PRD`; stories: `story` + `ready` or `blocked` |
| PRD reviewer | open `PRD` PRs whose head SHA has no verdict | verdict comment for the head SHA | unchanged |
| Team lead | `story` + `ready` | change folder, implementation, PR, merge | issue closed; dependents moved to `ready` |
| Code reviewer | open non-`PRD` PRs whose head SHA has no verdict | one review comment (must-fix and nits) with a verdict for the head SHA; never pushes code | unchanged |
| Bug hunter | the running app; the owner starts each hunt | at most three issues with reproduction steps, deduplicated | `bug` + `story`, no `ready` |

Backpressure limits come from config: the researcher waits while `propose` + `initial concept` holds N or more ideas that the owner has not approved; the bug hunter waits while N or more `bug` issues are open.

### 3.1 Team lead: phases

One story moves through these phases. Each tick performs exactly one phase transition and records the next phase in a status marker (section 6).

| Phase | Executor | What happens | Next |
|---|---|---|---|
| `claim` | script + model | claim the issue; create the branch `TOOLS-<issue>/<slug>` in the instance worktree and push it (an existing `TOOLS-<issue>/*` branch is reused) | `spec`, or the phase to resume |
| `spec` | spec-writer subagent | write the change folder (section 9) | `spec-review` |
| `spec-review` | spec-reviewer subagent | review the change folder; at most 2 rounds | `implement`, or `spec` |
| `implement` | implementer subagent | TDD; gates with turbo `--force`; apply the spec delta and archive the change folder; knowledge delta; push | `review`, or `implement` (next attempt) |
| `review` | reviewer subagent | local code review; visual QA for UI changes in both themes and interactive states, while the runner holds the dev-server lock; never pushes | `pr`, or `implement` |
| `pr` | model | open the PR with `closes #N` | `gate` |
| `gate` | **script only** | `gates.mjs` on the PR: pending means sleep; failing means `fix`; passing means `merge` (auto-merge on) or a wait for the human merge (auto-merge off, section 10) | `merge`, `fix`, or stay |
| `fix` | implementer subagent | address must-fix findings, CI failures and open review threads of a human (T-78); at most 3 rounds. On a merge conflict: merge `origin/main` into the branch, at most 3 conflict rounds (T-124) | `gate` |
| `merge` | **script only** | squash merge at the reviewed head SHA (only with auto-merge on), close the story, run `unblock.mjs`, release the claim, remove the worktree and the entries of the scratch worktrees that were inside it (#440) | done |

The role skill is `.claude/skills/afk-team-lead/SKILL.md`; the phase subagents are `.claude/agents/afk-spec-writer.md`, `afk-spec-reviewer.md`, `afk-implementer.md` (modes `implement` and `fix`) and `afk-reviewer.md`. A subagent takes the model of the tick, which the runner picks from `phaseModels`. The model never runs `gate` or `merge` and never merges.

**Counters.** The status marker carries the retry counters (section 6). `round` on `spec` and `spec-review` is the spec-review round (limit `retries.specReviewRounds`). `round` on `implement` and `review` is the local review round (limit `retries.fixRounds`); `attempt` on `implement` counts failed implementation ticks (limit `retries.implementAttempts`). The `pr` phase hands over to `gate` without a round; from there `round` is the fix round, counted by the runner (limit `retries.fixRounds`), and the `fix` phase hands it back unchanged.

**Every story has a local review (T-144, T-154).** A trial left it out for stories without UI. It ended on 2026-12-28 by its own rule: three of its eight stories needed a fix round for a defect that is visible in the diff. The numbers are on #262.

**Conflict rounds (T-124).** When `mergeable` is the only gate that fails, the runner sends the story to `fix` with `conflict=<k>` on the status marker and leaves `round` as it is: what others merged is not a fault of the story, so it spends no fix round. The runner counts `k` itself from the `phase=fix conflict=…` markers after the current claim. After `retries.fixRounds` conflict rounds under one claim it sets `needs human`, so a story never merges `main` for ever. When another gate fails as well, it is a normal fix round, and the merge is part of it. In `fix` the implementer merges `origin/main` (never a rebase or a force-push), resolves by the intent of both sides, regenerates generated files instead of merging them by hand, runs the gates and pushes. The new head SHA needs a new verdict and, on a risky path, a new `approved`.

**Story source (T-63, T-120).** A story is any `story` issue, and the issue is the one place for its requirements: the body and the owner's comments, also those on its pull request. A card or a PRD the issue links is background, not a second list of requirements. The runner does not start a story that has no list under `## Acceptance criteria`: it comments, adds `needs human` and takes the next one, without a model. A story without behaviour change (tooling, lint, CI) has no delta and states `No behaviour change` (section 9.2).

**Amending a story (T-82, T-127).** A story changes in two ways only: a human edits the issue body, or a login in `humans` posts an unmarked comment on the story issue or on its pull request (a human instruction, section 11). The summary of a review counts as such a comment; a comment on a line of code is a thread and has its own gate (section 10). Before every phase subagent the team lead passes the ids of those comments (`C1`…, section 3.4) as `owner comments`, and the subagent reads each by its id. **A comment always wins over the body**, because no agent can see when the body was edited; between two comments the newer one wins. So the owner takes a comment back with a newer comment, or by editing or deleting it, not by an edit of the body. Only the open pull request of the story counts: when it is closed and replaced by another one, a comment on the old one has to be repeated. No other comment changes what the story asks for.

**Deviations (T-120).** When an item of the story is not met as written, the team lead records it on the story issue: one `kind=deviation item=<id>` comment per item, with what was done instead and why. A deviation from an acceptance criterion does not stop the story; the code reviewer judges the reason. A deviation from a behaviour goes to the owner (`needs human`) before the next phase. The living spec describes the behaviour as built in either case (section 9.3).

**Story candidates (T-84).** Work a phase finds outside the story is never built in it and never filed by an agent. Every phase subagent lists it in its report; the team lead copies the items into the status comment of the phase under the heading `Story candidates` and gathers them into the PR body under `## Story candidates`. The human files the issues; the orchestrator session does it for them, as a trial (T-99).

**Pushing (T-83).** Phases push with `pnpm push`, which runs the architecture contour for a code change, stamps the verified SHA, branch and time in the git directory, then pushes the branch and confirms the remote ref. The pre-push hook skips the contour only for that branch at that SHA within 30 minutes and deletes the stamp after the skip. Writing the stamp by hand equals skipping the hooks; the bash guard denies it.

### 3.2 Bug hunter and the way of a bug (T-161)

**The hunt.** The owner starts one hunt by hand after a large feature: `pnpm afk:loop bug-hunter --once`. The runner holds the lock `devserver` for all of it, and starts no model while `backpressure.bugs` or more `bug` issues are open. The hunter runs the app on the empty database of the e2e suite, walks the features merged in the last 14 days and then the main flows, and reproduces each bug a second time from a clean start. It changes no code and takes no claim.

**The report.** `pnpm afk:bugs list` prints every bug, open and closed. `pnpm afk:bugs file` creates the issue with the labels `bug` and `story`. It refuses a report without `## Steps`, `## Expected`, `## Actual` or a numbered `## Behaviour` (`incomplete-report`), a title that a bug already has (`known-bug`), a fourth bug within two hours (`hunt-limit`), which is the longest hunt, and a bug at the limit (`too-many-open-bugs`). It redacts secrets and adds the acceptance criteria itself.

**The fix.** There is no fixer role: a bug is a story. The owner reads it and sets `ready`; the team lead fixes it with its usual phases and gates. The first acceptance criterion of every bug is a test that fails without the fix and passes with it, and the pull request shows both runs.

**Security.** The repository is public, so a security problem, or a doubt whether it is one, never reaches GitHub. The hunter writes it to `.afk/security/` in its worktree and ends with `AFK-NEXT: human`, which names only the path.

### 3.3 Code reviewer: process agreements (DEBT-08)

Seven process agreements held for seven epics before the afk framework (the BMAD retro, DEBT-08 rows 5–11). The code reviewer checks them as check 7.8 of its skill (item 8 of its review step), next to the seven checks before it. Each agreement applies only when its trigger is in the PR; otherwise the row is `not applicable`. The class follows the review rules of T-65: a finding is a must-fix only where the table says so, because it then falls under a must-fix kind of its own (missing test, spec mismatch); every other finding is a nit.

| # | Trigger | Check | Finding |
|---|---|---|---|
| 5 | The diff touches the API contract: a DTO, a controller, `openapi.json`, `packages/shared/core/src/api-contract/**` or `packages/adapters/backend-api/src/generated/**`. | The PR body states the drift class of the generated client: `no-op` (`git status --porcelain -- packages/shared/core/src/api-contract packages/adapters/backend-api/src/generated` is empty after `pnpm generate:client`), `additive-only` or `regenerated`, and the diff agrees with it. | Missing or contradicted by the diff: nit. A stale client is the `client-drift` CI job, not this check. |
| 6 | The PR claims visual QA of the running app. | The evidence names the checkout that served `:3000`, says the captures ran on the clean seed, and says the baseline was restored after captures that mutated data. | Missing: nit. |
| 7 | The change deviates from its card, story or living spec. For a story this row covers only what is not an item of section 3.4 (its scope and notes, the living spec). | Every deviation that needs the human's confirmation is listed in the PR body as a checklist item (`- [ ] …`). A story needs no such list: its deviations are recorded on the issue. | A deviation that is not listed: must-fix (spec mismatch; the concrete case is the changed line set against the text of the card, story or spec it departs from). A listed one: nit that names the item the human has to tick. |
| 8 | The diff changes the behaviour of a sensitive surface: authentication or sessions, a delete of user data (an endpoint, a repository method, a server action), the import. | A dedicated integration test exercises that behaviour through its real boundary (in the API: an HTTP-level spec against the Testcontainers database; in a frontend: an e2e or integration test), added or updated in this PR. | Missing: must-fix (missing test). |
| 9 | The change relies on a library default: behaviour that depends on an option it does not pass, of a dependency it adds, bumps or newly uses. | A test asserts the observed default of the pinned version, so a bump that changes it fails. | Missing: nit; a must-fix when the default decides security or money handling (missing test). |
| 10 | The acceptance criteria (card, story or change folder) name specific visual-QA captures; or the PR resumes the work of a crashed or taken-over agent. | Each named capture is in the evidence, or the PR amends the criteria in the record (the card or the change folder) in the same PR. A resumed PR has the full evidence set, not only the part made after the resume. | A named capture that is neither present nor amended: must-fix (spec mismatch; the concrete case is the named capture missing from the evidence). For a story: nit, because the evidence is text outside the repository and the local review is its gate. |
| 11 | The PR defers an item: a follow-up, "later", "out of scope", a `TODO`. | The item names an owner (a card, an issue, a role, a person) or a trigger that reopens it. | Missing: nit. |

### 3.4 Code reviewer: story items (T-120)

On the PR of a story (head branch `TOOLS-<issue>/*`, issue with the `story` label) the code reviewer gives every requirement a status, and a script computes the verdict. Every other PR keeps the review of T-65 with a verdict the reviewer states.

- **The items come from a script.** `pnpm afk:criteria list <pr>` (or `list --issue <n>`) numbers them by their order in the issue: `B1`… for the list under `## Behaviour`, `A1`… for the list under `## Acceptance criteria`, `C1`… for each unmarked comment of a login in `humans`, on the issue or on the pull request of the story, in one order of time (T-127). Nobody numbers them by hand, and the reviewer cannot skip one: a review without a status for every item is refused.
- **Statuses.**

  | Status | Meaning | Blocks |
  |---|---|---|
  | `done` | met in full, with evidence | no |
  | `partial`, `missing` | not met, or met in another way that nobody recorded | yes |
  | `unclear` | the reviewer could not confirm it; the note names the evidence that would settle it | yes |
  | `deviated` | a recorded deviation whose reason holds | only for a behaviour (`B`) |
  | `not-a-requirement` | an owner comment that asks for nothing (`C` only) | no |

- **Evidence.** A `done` behaviour names the `path:line` of the code and of a test. When all of its code is configuration (a workflow, a Dockerfile, a JSON file), which no test file can exercise, `CI` with a note that names the job stands for the test; a SQL or shell file is code, not configuration. A story in `apps/storybook/src/stories/` counts as a test, because the `storybook` job runs it (T-122). A `done` criterion or comment names a `path:line`, or one of `CI` (a job decides it, and the `ci` gate reads the job), `DIFF` (only the whole diff shows it, with a note) and `REPORT` (neither the diff nor CI can show it, such as a visual QA; the reviewer repeats the report unverified). The script checks that each file and line exists at the reviewed commit. It cannot check that a `done` is true: that is the judgement of the model.
- **The verdict.** `mustfix` is the number of blocking items plus the must-fix findings; `pass` means zero. The script writes the heading, the must-fix list and the table of items into the comment, and a hidden `<!-- afk-data:{…} -->` block with the same data as JSON at its end.
- **The text of the PR body never blocks a story.** The issue is the source of truth, and an edit of the body gives no new head SHA to review. A missing line or quote there is a nit.
- **Requirements have a version**, a hash of the issue body (ticked checkboxes aside), the owner's comments and the deviations. A verdict counts for one head SHA and one version, so a change of the story, or a comment of the owner on its pull request after a `pass`, brings the reviewer back to the same head, and the runner does not merge before that review.
- **A deviation from a behaviour waits on the owner.** When it is the only thing that blocks, the verdict is `changes` with `wait=human`, the gate is pending on the human, and no fix round starts. The owner accepts it with a comment on the story or on the pull request, or with an edit of the issue.
- **No criteria, no verdict.** The queue skips the PR of a story without acceptance criteria and its gate waits on the human.
- **Trying a change of the reviewer.** `/afk-code-reviewer <agent-id> --replay <pr> <sha>` reviews any commit of an open or merged PR, and `pnpm afk:criteria check` computes the verdict without posting it. A replay does not read the PR body, a comment or a later commit: they are newer than the commit and can name the very defect it has to find. So it takes the items from `pnpm afk:criteria list <pr> --replay`, which leaves out the owner's comments on the pull request, and `check` leaves them out too. The owner's comments on the story issue stay in, whatever their date.
- **The evals of the reviewer (T-143).** `docs/sdd/evals/code-reviewer/cases.json` is a list of past story commits with the answer each one must get, and `pnpm afk:evals run` replays them. A script grades a run from the review file and `afk:criteria check`, never from the prose: a defect counts only when a must-fix finding or a blocking item names the expected place, so `changes` for another reason is a miss.
  - **A run** gets a new worktree at `origin/main` with the arguments of a tick, and the skill and the preamble of `--skill-ref` (`origin/main` without it). The eval files are taken out of that worktree. It posts nothing.
  - **Green** in the full suite: a defect is found in at least 2 of 3 runs; a clean commit passes in 3 of 3, or, after exactly one miss, in 5 of 6. `--smoke` runs each smoke case once; a case that fails is repeated and needs 2 of 3.
  - **The record** is one JSON file under `runs/`, with the hash of the skill, the preamble and the case list. `pnpm afk:evals check` reads the files only and runs in the CI job `ai-setup`: `NOT RUN` without a complete full or smoke record for the current hash and model, `RED` when any such record has a red case, also when a later one is green. A run of chosen cases (`--case`) never counts, not even a red one: read its result yourself.
  - **When to run.** Smoke once per pull request that changes the skill or the preamble, on its last commit and before `approved` is asked for: `pnpm afk:evals run --smoke --skill-ref <branch>`. In full for a new model, a new major version of the CLI, a changed case list or a change of the verdict rules; `check` sees only the first and the third of these, and it cannot tell that a smoke record is not enough for them. Smoke costs about 3 USD, the full suite about 30 USD and an hour (`--max-cost-usd 40`; the default is 8, and a run stops before the limit).
  - **What it does not show.** With step 7.5 and the section "Story items" cut out of the skill, all four defect cases that were tried stayed green: the suite then measures the model more than the skill. A green record means "still finds these defects", not "every part of the skill works". The results are in `docs/sdd/evals/code-reviewer/README.md`.
  - **The cases are not for tuning.** An expectation is not changed to fit an answer, and a red record stays. The cases with `isHoldOut` run only in the full suite; do not read their results while you change the skill.

### 3.5 Product manager: phases (SDD-07)

One concept moves through these phases. The skill is `.claude/skills/afk-product-manager/SKILL.md`, the shape of the files its `template.md` (section 9.5).

| Phase | Executor | What happens | Next |
|---|---|---|---|
| `grill` | model | claim the concept, move it to `in discovery`, create the branch `TOOLS-<concept>/prd-<slug>`; read the repository, research, post one `kind=grill` comment with numbered questions and a recommended answer each; set `needs input`, release the claim | `answers`, or `write` when nothing is open |
| `answers` | model | claim again, read the answers; with no comment of the owner after the questions it only finishes the hand-over and waits; an open question after round 2 takes the recommended answer and is listed in the PRD as an assumption | `write`, or `grill` round 2 |
| `write` | model | the PRD and the story files, the format check, the pull request with the label `PRD` | `gate` |
| `gate`, `merge` | **script only** | as for a story; after the merge the runner creates the story issues (section 10) | `fix`, `merge`, done |
| `fix` | model | must-fix findings of the PRD reviewer, comments of the human, a conflict with `main`; at most 3 rounds | `gate` |

- **It asks only what the owner decides:** scope, what a user sees, money and existing data. A fact in the repository is never a question. It never decides silently: what nobody answered is listed under `## Assumptions`, and the owner accepts it with `approved`.
- **It writes story files, no spec delta (T-156).** The spec writer of each story writes the delta against the code of that day.
- **It writes no code and creates no issue.** Its pull request holds `docs/product/prds/**` and, for a real impact, `docs/architecture/target-architecture.md` (T-31).

### 3.6 PRD reviewer (SDD-07)

One tick gives one pull request with the label `PRD` a verdict for its head SHA; the skill is `.claude/skills/afk-prd-reviewer/SKILL.md`. It has no story items (section 3.4): the reviewer states the verdict, and `pass` means no must-fix. It checks the files of the pull request, the answers of the owner, the scope, each story on its own, testable behaviours, edge cases, size and order, consistency with the rules, specs and earlier PRDs, and the architecture impact. A must-fix is a text from which a team lead would build the wrong thing, could not build it, or could not tell when it is done. Its comment starts with a short summary for the owner, who decides with `approved`. No eval suite measures this role yet: the first real PRDs are its first cases.

### 3.7 Researcher and concept reviewer (T-162)

**When.** The owner starts them by hand when few stories are left: `pnpm afk:loop researcher --once`, one idea per run and usually three runs, then `pnpm afk:loop concept-reviewer --once` for each idea. Neither takes a claim, and neither changes code.

**The researcher.** `pnpm afk:ideas list` prints every idea, open and closed, and `nextArea`: the area of `focusAreas` with the fewest fresh ideas (open, or younger than 90 days; the first area of the config wins a tie). `pnpm afk:ideas file` creates one issue and writes the area into its marker. It refuses an idea without its six sections, or whose evidence names neither a link nor a file (`incomplete-report`), a title that an idea already has (`known-idea`), and an idea at the limit (`too-many-open-ideas`). A security problem is never an idea: section 3.2 says where it goes.

**The concept reviewer** argues against the idea: value, scope, alternatives, risks. `pnpm afk:ideas review` posts the comment and moves the label in one command. `worth` and `doubtful` hand the idea to the owner with `initial concept`: a weak idea is the owner's to reject. Only `duplicate` closes an issue, as not planned, and only an older idea can be the original. A second run after a comment without its label finishes what the comment says and posts nothing. When the owner opens a duplicate again or puts `propose` back, the idea gets a new review; an idea that was opened again can never be called a duplicate.

**After it.** The owner closes the idea or sets `approved concept`, and the product manager takes over (§3.5). An approved concept keeps `initial concept`; it counts neither for the limit nor for the inbox.

**The web.** Only the researcher needs it. The repository is public and so is a search: a query names nothing about the owner, their data or this project.

### 3.8 The brief of a new tool (T-164)

The skill `afk-setup` is not a role and has no tick: the owner runs `/afk-setup <idea>` in a session. It interviews the owner in rounds, cuts the idea down to one first version and writes `docs/product/<slug>/brief.md`. After the brief is merged, it files one concept for the first version, with the labels `idea` and `initial concept`. The owner sets `approved concept`, and the product manager takes over (section 3.5). The owner may answer its questions in the same session, which passes them on (T-168, section 6). The skill writes no code, PRD or story.

The repository is public, so a brief holds no personal facts of the owner.

## 4. Labels

Label names live in `afk.config.json`; scripts and skills refer to them by key, never by literal string.

| Key | Default name | On | Meaning | Who may set |
|---|---|---|---|---|
| `idea` | `idea` | issue | permanent marker of every proposal, open or closed; the dedup index | agent |
| `propose` | `propose` | issue | waits for concept review | agent |
| `initialConcept` | `initial concept` | issue | reviewed; waits for the human | agent |
| `approvedConcept` | `approved concept` | issue | the human approved the concept | **human only** |
| `inDiscovery` | `in discovery` | issue | the PM is researching and writing the PRD | agent |
| `needsInput` | `needs input` | issue, PR | an agent asked a question and waits | agent sets, human answer clears |
| `prd` | `PRD` | PR | a PR that holds a PRD and stories | agent |
| `approved` | `approved` | PR | human approval for the current head SHA | **human only** |
| `story` | `story` | issue | a story to implement | agent |
| `ready` / `blocked` | `ready` / `blocked` | issue | blockers closed, or not yet | agent, through `unblock.mjs` |
| `inProgress` | `in progress` | issue, PR | claimed by an agent | agent, through `claim.mjs` |
| `bug` | `bug` | issue | a bug | agent |
| `needsHuman` | `needs human` | issue, PR | retries exhausted, or a risky path | agent |
| `papercut` | `papercut` | issue | the one issue that collects "what got in my way" (section 14) | orchestrator session |

`labels.mjs` validates every move against the allowed transition graph and refuses to add a human-only label. It removes `approved` from a PR whose head SHA changed after the label was applied.

- **Commands.** `labels.mjs move <number> <fromKey> <toKey>`, where `none` on either side means a plain add or a plain remove; `labels.mjs sync-approved <pr>` drops a stale `approved`. `in progress` moves only through `claim.mjs`, and `blocked → ready` only through `unblock.mjs`. A role that needs a move outside the graph adds it to `TRANSITION_LIST`, with a test, in its own card.
- **A move is add-then-remove with a rollback**, not atomic. GitHub has no safe atomic swap: replacing the whole label set would silently drop a label a human added in between.
- **`needs input` is answered** when a comment by a login in `humans` is newer than the last `labeled` event of `needs input`. The queue then offers the item with `inputAnswered: true`, and the role removes the label with `labels.mjs move <n> needsInput none`, which checks the same condition.
- **`needs human` is cleared** on a PR by `gates.mjs` only when a valid `approved` (section 10) is newer than the `needs human` label; a `needs human` set after the approval stays. On an issue no script removes `needs human`: the human removes it, and until then it also holds the PR of the story (section 10).

## 5. Config

`afk.config.json` at the repo root, validated against a JSON schema on every script start.

```json
{
  "humans": ["<owner login>"],
  "project": {
    "branchPrefix": "TOOLS-",
    "storyTestPattern": "apps/storybook/src/stories/**/*.stories.tsx",
    "envExamplePaths": [".env.example"]
  },
  "labels": { "idea": "idea", "needsHuman": "needs human" },
  "labelDetails": { "idea": { "color": "c5def5", "description": "afk: …" } },
  "roles": {
    "team-lead": {
      "instances": 1,
      "model": "claude-sonnet-5-6",
      "phaseModels": {
        "spec": "claude-opus-5-6",
        "spec-review": "claude-opus-5-6",
        "implement": "claude-opus-5-6",
        "review": "claude-opus-5-6",
        "fix": "claude-opus-5-6"
      },
      "tickBudgetUsd": 15
    },
    "code-reviewer": {
      "instances": 1,
      "model": "claude-opus-5-6",
      "tickBudgetUsd": 5,
      "idleMinutes": 3
    }
  },
  "autoMerge": true,
  "prdStories": { "autoReady": false },
  "budgets": { "dailyUsd": 150, "storyUsd": 30 },
  "claim": { "ttlMinutes": 90, "heartbeatMinutes": 30, "rereadSeconds": 5 },
  "retries": { "specReviewRounds": 2, "implementAttempts": 2, "fixRounds": 3 },
  "backoffMinutes": [5, 10, 20, 30],
  "backpressure": { "ideas": 5, "bugs": 10 },
  "focusAreas": ["ux", "accessibility", "performance", "features", "competitors"],
  "riskyPaths": [
    "apps/api/src/auth/**",
    "packages/adapters/auth/**",
    "scripts/afk/**",
    "afk.config.json",
    ".claude/**",
    ".mcp.json",
    ".github/**",
    ".husky/**",
    "scripts/ops/ci-ok.mjs",
    "scripts/ops/changed-areas.mjs",
    "scripts/ops/guard-bash.mjs",
    "scripts/check-architecture.mjs",
    "scripts/check-fixtures.mjs"
  ],
  "evals": "docs/sdd/evals",
  "notify": { "command": "scripts/afk/notify-macos.mjs" }
}
```

The numbers are starting values, recalibrated from the prototype checks and the pilot report. `storyUsd` (30) and the `tickBudgetUsd` of the team lead (15) come from the pilot (T-64): the team-lead ticks of its most expensive story cost 17.49 USD (the cap does not count the review), and its most expensive tick 11.48 USD. A story that reaches the cap stops with `needs human` before it gets expensive; the human splits it, or removes the label and allows the same amount again (section 13). The tick budget stays at half of the story cap or less, because a tick with an unknown cost is logged at that budget (section 13), and one such tick must not stop a story on its own.

- **`autoMerge`** (required, boolean) is the switch of the two-stage merge policy (section 10). `true` (the setting now): the runner merges PRs of `story` issues and of concepts (T-155); every other PR is still merged by the human, or by the orchestrator session for them (T-99). `false`: the runner never calls `gh pr merge` and stops at a passed gate. The file is a risky path, so the switch itself can only change through a PR the human approved.

- **`project`** (required, all three keys) holds what the scripts have to know about this repository. No script names the repository itself, so a second repository runs `scripts/afk` as it is and changes the config only. The roles in `.claude/` are not covered by this.
  - `branchPrefix`: the branch of a story is `<branchPrefix><issue>/<slug>`. Wherever this document writes `TOOLS-<issue>/*`, the scripts read the prefix from here. It is compared as text, so `A.B-` does not match `AxB-`. The schema rejects an empty prefix and one that git does not take in a branch name.
  - `storyTestPattern`: the glob of the stories a CI job runs as tests (T-122), so a story file it matches counts as a test in a review. It is the glob of `apps/storybook/.storybook/main.ts`, and a test compares the two.
  - `envExamplePaths`: the files, relative to the root, whose variable names the redaction of comments reads (section 11). `[]` says that the repository has none; then only the known secret shapes are redacted. A file that is named here and cannot be read stops the script (T-135).
- **The tests do not read this config.** They take `scripts/afk/testing/afk.config.json`. Only `scripts/afk/repository.test.mjs` checks the values of this repository: this file, the Storybook glob, the scripts of `ci.yml` and the names in the env examples. A second repository writes its own version of that one test file and takes the others as they are.
- **`labelDetails`** holds the colour and description of each label, keyed like `labels`, so `labels` keeps its `key: name` shape. `pnpm afk:bootstrap-labels` creates or updates the labels from both maps.
- **`tickBudgetUsd` is optional in the schema, required to run.** `team-lead` (15) and `code-reviewer` (5) have a decided value (T-37); `product-manager` (8) and `prd-reviewer` (5) keep their starting values after the first PRD: its most expensive ticks cost 1.71 and 1.36 USD, and one PRD is too few to lower them (SDD-07); `bug-hunter` (5) has a decided value (T-161); `researcher` (6) and `concept-reviewer` (4) are starting values (T-162). The runner refuses to start a role without `tickBudgetUsd`.
- **`evals`** (optional) is the directory of the eval cases and records (section 3.4). Without it `pnpm afk:evals check` says so and passes, so a repository without reviewed pull requests needs no cases.

### 5.1 Model per role (T-33, T-89, T-92)

| Tier | Model | Roles and phases |
|---|---|---|
| Strongest | `claude-opus-5-6` | product manager, spec writer, implementer; spec reviewer, PRD reviewer, concept reviewer, code reviewer |
| Light | `claude-sonnet-5-6` | researcher, bug hunter, the per-tick orchestrator of the team lead |
| None | scripts | queue polling, claim, labels, gates, merge, unblock, notifications |

The first code reviewer runs on Claude (T-65). Running it on Codex is an experiment that follows SDD-06, not a starting condition.

## 6. Markers

Every comment an agent posts starts with one hidden marker line:

```
<!-- afk:role=<role> agent=<agent-id> kind=<kind> [key=value …] -->
```

- `role`: a role key from config, or one of the two names that are not roles, `orchestrator` and `review-comments` (below).
- `agent`: `<role>-<instance>`, for example `team-lead-1`.
- `kind`: one of `claim`, `takeover`, `status`, `proposal`, `review`, `grill`, `report`, `deviation`, `papercut`, `bug` and `idea` (the first line of an issue that the bug hunter or the researcher filed), `concept-review`, `body` (the first line of a PR body written by `pr-body.mjs`, below).
- Keys by kind:
  - `claim`, `takeover`: `at=<ISO 8601 UTC>` (the last heartbeat), `prev=<comment id>` on a takeover;
  - `status`: `phase=<next phase>`, `round=<n>` where a retry limit applies, `attempt=<n>` on `implement`, `conflict=<n>` on a `fix` that only resolves a merge conflict (section 3.1);
  - `review`: `sha=<head SHA>`, `verdict=pass|changes`, `mustfix=<count>`; on the PR of a story also `story=<issue>`, `req=<requirements version>` and, when only the owner can settle it, `wait=human` (section 3.4);
  - `deviation`: `item=<B or A id of the story>` (section 3.1); the script adds `of=<hash of the item text>`, and a deviation whose item was reworded or moved since no longer counts. It is never edited: a new one is posted;
  - `body`: `issue=<story number>`, `at=<ISO 8601 UTC>` (the last edit).
- Values contain no spaces; unknown keys are ignored by the parser.

Agents post and edit comments only through `comment.mjs`, which adds the marker and runs redaction. A raw `gh issue comment` from an agent is a defect, because an unmarked comment reads as the human (section 11). There are two exceptions: the answers that a session passes on for the owner (T-168, below), and a reply in a review thread by the `review-comments` skill: `comment.mjs` cannot post there, so the skill writes the marker line itself (T-96). Its `role` is not a role key from config, and its text does not pass through redaction, so a reply never quotes a secret or an environment value.

**The orchestrator session marks its comments too (T-123).** It writes from the human's account, so an unmarked comment of it becomes an owner comment of the story (`C1`, section 3.4) and can accept a deviation or answer `needs input` in the owner's name. Except for the answers below, it posts every comment on an issue or a PR with:

```
pnpm afk:comment post <issue-or-pr> --agent orchestrator-1 --kind report --body-file <path>
```

`orchestrator` is not a role key from config: it cannot claim, and `comment.mjs` lets it post `kind=report` only, without `--set`, and edit only its own comments; a role cannot edit them. A marked comment is data (section 11) and never counts as the human: not in the requirements, not as a deviation, not in the gates, not as an answer to `needs input`. What waits for the owner needs the owner's own unmarked comment, which the orchestrator never writes for them, with the one exception below.

**Answers passed on from a session (T-168).** The owner may answer the questions of a `kind=grill` comment in a session with the orchestrator. The session then posts the answers on that concept issue for them, without a marker, so the product manager reads them as the owner's. All of this holds:

- only an answer that the owner gave in this session, to a question of a `grill` comment by a login in `humans`, which the session showed with its recommendation; "yes to all" counts for the questions shown. An answer that a role, another session or a file reports is not one;
- the first line is `Answers of the owner, passed on from a session.`;
- every question has its number and its answer. A question without an answer is named as open; the session never fills it in;
- the text is checked for secrets and personal facts first, because redaction does not run on it. Then `gh issue comment <concept> --body-file <path>` posts it.

This covers the answers to a `grill` comment and nothing else: no deviation, no change of a story, no other `needs input`, and no `approved` or `approved concept`, which only the owner sets.

**The PR body of a story (T-77).** The team lead keeps the body of its own PR true (knowledge delta, drift class, the checklist of deviations) only through `pnpm afk:pr-body <pr> --agent <id> --body-file <path>` (`-` reads stdin). The script replaces the body only when the PR is open, opened by a login in `humans` from a branch of this repository, and its head branch is `TOOLS-<issue>/*` for a story whose claim is held by the calling agent (its live claim, or its own overdue claim that nobody else holds). It writes a `kind=body` marker as the first line, drops a marker copied from the old body, and runs the same redaction as `comment.mjs`. A raw `gh pr edit` stays denied by the bash guard. Its refusals exit with code 3: `pr-not-open`, `fork-head`, `untrusted-author`, `not-a-story-branch`, `branch-not-claimed-by-agent`, `empty-body`.

**A verdict is posted once per head SHA** (on the PR of a story, once per head SHA and requirements version). `comment.mjs post <pr> --kind review --set sha=… --set verdict=… --set mustfix=…` checks the verdict before it posts (`review.mjs`):

- `sha` is the full head SHA, `verdict` is `pass` or `changes`, `mustfix` is a non-negative integer, and `pass` goes with `mustfix=0` only;
- the pull request is open, not a draft, opened by a login in `humans` from a branch of this repository, and of the reviewer's type (code reviewer on a non-`PRD` PR, PRD reviewer on a `PRD` PR);
- `sha` is still the head (otherwise `head-moved`: a push arrived during the review), and that head has no verdict of this role yet (`head-sha-already-reviewed`; for a story, no verdict for the current requirements version);
- on the PR of a story, `verdict` and `mustfix` are not passed: `--review-file <json>` holds the item statuses and the findings, and the script computes both (section 3.4). It refuses with `requirements-changed` when the story changed during the review.

A `kind=review` comment is never edited (`verdict-is-immutable`): a new push gets a new comment. A reviewer posts no inline comments and no GitHub review, because those cannot carry the marker; findings name `path:line` in the one comment.

## 7. Tick protocol

A tick is: detect, claim or resume, work, write back, report.

1. **Detect (script).** The runner calls `queue.mjs <role> --agent <id>`. It returns, oldest first, the item this agent already holds (with its `phase`, `round`, `attempt` and `statusCommentId`), otherwise the next eligible item. For the team lead and the product manager a held item also counts when the issue was closed under the claim (`closed: true`, which is how a human merge shows up), and an eligible item that already has a status marker (it came back from `needs human` or `needs input`) carries `resume.phase`. When that last phase was `fix`, `gate` or `merge`, `resume.phase` is `gate` (with the original in `resume.lastPhase`), so the gates are evaluated first and `fix` runs only when they still fail (T-79). `resume.carriedLineList` holds the `UI:` and `KNOWLEDGE-DELTA:` lines of that status, and the claim copies them into its new status. It skips live claims of other agents, `needs human` and `needs input` (an answered `needs input` is offered with `inputAnswered: true`, section 4). It skips every item opened by a login outside `humans`; reviewers also skip drafts, fork heads and pull requests with a merge conflict (`merge-conflict`: the head has to change, section 10), and are offered one whose mergeability GitHub has not computed after the rereads with `mergeability: "unknown"`; the code reviewer is the one role that is offered a `needs human` pull request (until its head SHA has a verdict), so that the human is never asked to approve an unreviewed risky-path PR, and it never changes that label; it is not offered the pull request of a story without acceptance criteria (section 3.4); reviewers get `previousReview` (comment id, SHA, verdict, must-fix count) with an item whose earlier head SHA was reviewed; the product manager is offered a concept with `approved concept`, and one `in discovery` without a claim, only when a login in `humans` applied the last `approved concept` label. The researcher and the bug hunter get a backpressure answer instead of an item when their limit is reached. For the team lead it runs `unblock.mjs` first. The stories of a merged PRD need no queue of their own: the concept stays held until the runner has created them (section 10). The runner starts the model with `AFK_ITEM=<n>`, and the queue command then answers with that item only (`pinnedItem`), or with `item: null` when it has left the queue, so a role never works on another item than the one its cost is logged under (T-131).
2. **No work means no model.** If the queue is empty the runner does not start Claude at all; the idle tick costs nothing. The same holds for the `gate` and `merge` phases, which the runner executes itself. It also claims a story that resumes at `gate` and reads the gates in the same tick (T-131); only the takeover of a stale claim stays with the role.
3. **Claim or resume.** A new item is claimed (section 8). A held item is resumed from its status marker.
4. **Work.** The role skill runs one phase. Heavy phases run in a subagent with a fresh context. The heartbeat is refreshed at the phase boundary and at least every `heartbeatMinutes` inside a long phase.
5. **Write back.** Post or edit the marker comment, move labels through `labels.mjs`, and either keep the claim with a `status` marker naming the next phase, or release it.
6. **Report.** The last line of the tick's output is the directive.

A tick is complete when the item moved to its next phase, or was released with a comment that says what blocks it. A claim with no `status` marker newer than the claim is a dangling claim and is forbidden.

### 7.1 AFK-NEXT

```
AFK-NEXT: continue          more work is ready; run the next tick now
AFK-NEXT: wait <seconds>    waiting on something external
AFK-NEXT: idle              nothing to do; the runner backs off
AFK-NEXT: human <reason>    a human is needed; notify, then idle
AFK-NEXT: stop <reason>     unsafe or broken state; notify and exit
```

When the state in GitHub contradicts reality (a claim on a closed issue, a branch that does not match its PR), the agent reports and returns `stop`; it never repairs history.

## 8. Claim protocol (T-36)

- **A claim is** the `in progress` label plus a `kind=claim` marker comment. It is held for the whole story by one instance, across ticks.
- **Acquire.** Post the claim, wait `rereadSeconds`, re-read all live claims on the item. The earliest `created_at` (GitHub server time) wins; on a tie the lower comment id wins. A loser deletes its own claim comment and asks the queue for another item.
- **Heartbeat.** Editing the claim comment's `at=` value. Due at every phase boundary and every `heartbeatMinutes` inside a phase.
- **Stale.** A claim whose `at=` is older than `ttlMinutes` is stale. `claim.mjs reap` lists stale claims.
- **Takeover.** Another instance posts `kind=takeover prev=<old claim id>`, and continues from the existing branch, change folder, PR and last status marker. It never restarts from scratch and never deletes the old branch.
- **Stale claims are taken over, not re-claimed.** `claim.mjs claim` on an item whose only claim is stale is refused with `stale-claim`; the caller must `takeover`. A takeover supersedes the claim named in `prev`, so a heartbeat from the old holder answers `superseded`. An agent's own overdue claim is refreshed by its heartbeat, not taken over.
- **Release.** On close, on `needs input`, and on `needs human`. Releasing removes `in progress` and edits the claim marker to `kind=report`.

If prototype check 2 fails its threshold, a local file lock in `.afk/locks/claims/` becomes the primary lock (all runners share one machine) and the comment stays as the visible trace.

## 9. Specs and changes (T-39)

The model follows OpenSpec's shape with our own implementation.

### 9.1 Living specs

`docs/specs/<capability>/spec.md` describes how the system behaves today. A capability is a user-facing area, not a code slice, so refactors do not rename specs. The one exception is `operations` (T-100): the behaviour of the API that starting and monitoring it depends on, not a screen. The capability list is fixed by the target architecture document (ARCH-01).

```markdown
# <Capability>

## Purpose
<one paragraph>

## Requirements

### Requirement: <name>
The system SHALL <behaviour>.

#### Scenario: <name>
- GIVEN <state>
- WHEN <action>
- THEN <observable outcome>
```

Every scenario has at least one test that exercises it. `specs.mjs check` validates the syntax only; the code reviewer verifies that scenarios and tests correspond and that the spec matches the code.

Every capability has its baseline file since ARCH-09 `09a` (2026-12-26); `navigation` was the last one. Stories started some of them, and the slice migrations added the behaviour they moved.

### 9.2 Changes

The team lead creates `docs/changes/<issue>-<slug>/` on the story branch:

| File | Content | Required |
|---|---|---|
| `design.md` | how; only when there is a non-obvious technical decision | no |
| `tasks.md` | the line `Story: #<issue>`, then the implementation checklist | yes |
| `specs/<capability>/spec.md` | the delta: `## ADDED Requirements`, `## MODIFIED Requirements`, `## REMOVED Requirements` | yes, or the line `No behaviour change` in `tasks.md` |

**Every behaviour has a planned proof.** `tasks.md` names, for each behaviour (`B…`) of the story, the test file that will prove it, or `CI` with the job where section 3.4 allows that. The code reviewer later accepts a behaviour only with such a line, so a missing one costs a fix round after the pull request.

- The test has to be able to show the behaviour. A layout, a width or a position needs a browser test in `apps/e2e`: jsdom computes no layout, so a unit test cannot show it.
- An acceptance criterion that says visual QA alone shows a behaviour does not replace the test. The plan still has the browser test; the criterion itself is no finding.
- A behaviour of an instruction for a model (a skill, an agent file) has no test file. Its proof is a run, and `tasks.md` says on which input and what the run has to show.

The change folder does not restate the story: there is no `proposal.md` (T-123). A folder written before that has one, and `specs.mjs check` still accepts the line `No behaviour change` in it. The story issue is the source of requirements (T-120); the living spec is the source of truth about behaviour, and every change of behaviour updates it (section 9.3).

### 9.3 Archive

Archiving happens in the same code PR, as the last step of `implement`, before the review:

1. apply the delta to the living spec;
2. move the change folder to `docs/changes/archive/<YYYY-MM-DD>-<slug>/`.

So `main` never holds an implemented but unarchived change, and the reviewer sees the final living spec. The archive is excluded from agent context and from linters; it is read only through a direct link.

### 9.4 Knowledge delta

A code PR that changes how the system is built updates the living documents in the same PR: `docs/architecture/target-architecture.md`, the nested `AGENTS.md` of the touched package, and `docs/modernization/decisions.md`. Otherwise the PR body states `Knowledge delta: none`. The code reviewer checks the claim.

### 9.5 Architecture and PRDs (T-31)

**The files of a PRD (T-155).** `docs/product/prds/<NNN>-<slug>/` holds `prd.md`, with the sections `## Problem`, `## Goals`, `## Non-goals` and `## Architecture impact`, and one file per story, `stories/<NN>-<slug>.md`: a `# ` title, an optional line `Depends on: <NN>-<slug>, …` that names earlier stories of the same PRD, and the lists `## Behaviour` and `## Acceptance criteria`. `pnpm afk:prds check` names every problem of the format; it runs in the CI job `ai-setup` and in `pnpm gates`. One pull request holds one PRD.

There is no architecture phase per PRD. Every PRD has a mandatory "Architecture impact" section; when the impact is real, the edit to `target-architecture.md` is part of the PRD PR and is approved with it.

## 10. Merge policy and gates

`gates.mjs <pr>` prints JSON with one entry per gate and an overall `pass`, `pending` or `fail`. **The command only reads unless it gets `--sync` (T-95).** The gates come with a label sync: it removes an `approved` that is older than the head SHA, it adds `needs human` to a risky-path PR without a valid approval, and it removes `needs human` after one (below). Without `--sync` these changes are listed under `plannedCallList` and not made, and `actionList` is empty; `--dry-run` is accepted and means the same. `--threads` lists the review threads only. The runner calls the gate function directly and does the sync in the `gate` and `merge` phases, so only for the PR of a claimed story. On any other PR (a card PR, a dependency bot) nothing syncs the labels until a human runs the command with `--sync`. A model role never uses `--sync`.

| Gate | Code PR | PRD PR |
|---|---|---|
| `mergeable`: no merge conflict with the base branch (T-124) | yes | yes |
| Required CI checks green on the head SHA | yes | yes |
| Latest reviewer verdict is `pass` for the head SHA, and for a story also for the current requirements version (section 3.4) | code reviewer | PRD reviewer |
| `main-tested`: no code reached the base branch after the CI of the pull request started (T-153) | yes | yes |
| `mustfix=0` | yes | yes |
| `human-threads`: no unresolved review thread opened by the human (a login in `humans`, no `afk:` marker) (T-78) | yes | yes |
| `approved` label applied at the head SHA | only if a risky path is touched | always (T-30) |
| `blocking-labels`: no `needs human` and no `needs input` on the PR, nor on its story issue | yes | yes (the PR only) |
| `open`: the PR is open (closed fails, draft is pending) | yes | yes |
| `author`: the author is in `humans` and the head is not a fork (section 11) | yes | yes |

- **Risky paths (T-22, T-58, T-167).** Migrations are not on the list while the databases hold test data (T-167). The list covers access (auth) and the framework's own guard rails (`scripts/afk/**`, `afk.config.json`, `.claude/**`, `.mcp.json`, `.github/**`, `.husky/**` and five scripts, below), so an agent can never merge a change to the rules that constrain it. When the diff matches `riskyPaths`, `gates.mjs` adds `needs human`. The human reviews and adds `approved`; the agent then merges once the other gates pass. A new push removes `approved`. `.mcp.json` is in the list because each of its entries is a command that the runner starts with every tick (T-129, section 12).
- **The generated API client is not a risky path (T-140).** `packages/shared/core/src/api-contract/**` and `packages/adapters/backend-api/src/generated/**` hold only what the generator writes from the API. The CI job `client-drift` generates them again and fails on any difference: a stale file, an edit by hand, or an added file, because the generator empties both directories first. `changed-areas.mjs` starts the job for every change in them, and `ci-ok` fails when it is red. What decides their content is ordinary code that the code reviewer reads: the DTOs, `openapi-ts.config.ts`, and the `generate:client` script of `packages/adapters/backend-api` with its task in `turbo.json`, because the job proves nothing when that script generates nothing.
- **Which gate scripts are risky paths.** Scripts that a PR could weaken with every check still green: `scripts/ops/ci-ok.mjs` and `scripts/ops/changed-areas.mjs` decide which red or skipped jobs count, so no job can catch a change to them; `scripts/check-architecture.mjs` and `scripts/check-fixtures.mjs` start the architecture rules and have no test; `scripts/ops/guard-bash.mjs` guards the roles while they run, not in CI. A script whose own tests turn the `test` job red is not listed (`scripts/check-i18n-parity.mjs`, `scripts/ops/check-pinned-versions.mjs`), and neither are the push scripts, because CI repeats their checks. The root `package.json` is not in the list either, because it changes with every root dependency; the next item covers it.
- **Scripts of the root `package.json` that CI runs (T-58).** When the diff has the file, `gates.mjs` compares it at the merge base and at the head SHA. A PR that changes, adds or deletes one of these scripts is treated like one that touches a risky path, and `changedCiScriptList` names them: every script that `.github/workflows/ci.yml` calls through `pnpm`, its `pre` and `post` script, and the scripts that `pnpm install` runs. The names are read from the workflow of the checkout that runs the gates, not from the PR. A change of a dependency or of another script needs no approval. A file that is missing or is not JSON makes the PR risky (`changedCiScriptList: null`). Not covered: the scripts of the workspace packages, and `turbo.json`; they stay with the code reviewer.
- **Limits of the architecture rules.** The CI job `arch-contour` compares `architecture-limits.json` with the base of the PR and fails when a limit grew, or when a rule that the base already has got a new entry. A new rule may bring its first limits. The label `approved` does not change this result.
- **Merge conflicts (T-124).** GitHub starts no `pull_request` workflow on a PR with a merge conflict, so its `ci` gate would stay pending for ever. The `mergeable` gate reads the field of the same name of the PR (REST; `gh pr view --json mergeable` names in brackets). `false` (`CONFLICTING`): the gate fails with the reason `merge-conflict` and the story goes to `fix` (section 3.1), also while the PR waits for the human to merge it. `true` (`MERGEABLE`): it passes; a PR that only a rule or a red check blocks is `true`. `null` (`UNKNOWN`): GitHub still computes it, which a push to the base branch starts again. The script rereads it up to 3 times, 3 seconds apart; after that the gate is pending on `github` with the reason `mergeability-not-computed`, and the runner waits as it does for CI. Each such tick is in the log (`waitingOnList`), and from the fifth in a row the runner returns `AFK-NEXT: human` instead of `wait`; it keeps the claim, sets no label and goes on by itself once GitHub answers.
- **`main` moved after CI (T-153).** CI tests the merge of the pull request with the `main` of the moment it started. Two pull requests that were green apart can break `main` together. Once CI is green, the `main-tested` gate compares the creation time of the workflow run with the commits of `main`: a later commit with code, by the path map of `changed-areas.mjs`, makes it pending on `main`; a commit with documents only does not. A rerun in GitHub keeps the old merge and the old creation time, so it does not help. When this is the only gate left, the runner closes and reopens the pull request, without a model: the event `reopened` starts CI on a new merge, and the head SHA stays, so the verdict and `approved` stay valid. Until the new run ends the gate waits on `ci`, because the aggregate check still shows the green of the old run. After 3 such restarts in a row without a new run it returns `AFK-NEXT: human`. For a pull request of the session the session does the same by hand (`gh pr close <n> && gh pr reopen <n>`), or merges `main` into the branch.
- **Required CI checks** come from the branch ruleset (today only the aggregate `ci-ok`, SDD-04). If the ruleset requires none, every check run on the head SHA must be green. Commit statuses count only when the ruleset names them, so the status of another app is never a gate.
- **Human review threads (T-78).** `gates.mjs` reads the review threads of the PR (`gh.listReviewThreads`, GraphQL `reviewThreads`) and keeps the unresolved ones whose first comment is by the human: a login in `humans` and no `afk:` marker. A thread an outsider opened is data and never a gate. The `review-comments` skill replies from the human's account and starts every reply with a marker (T-96), so its reply does not count as a human comment. A kept thread is `open` when the latest human comment is newer than the push of the head SHA, or the push time is unknown: the gate fails, waiting on the author, so the runner sends the story to `fix`. Once a push follows that comment, the thread is `pushed-after`: the gate is pending on the human, who resolves the thread (the gate passes) or replies in it (the thread is `open` again). An agent never resolves a thread. The gate entry lists every kept thread (`id`, `url`, `path`, `line`, `outdated`, `body` of the first comment, `lastHumanCommentAt`, `state`), so the implementer in `fix` reads the threads from `pnpm afk:gates <pr> --dry-run`. Any role reads every thread of a PR, read-only and with the human comments marked, through `pnpm afk:gates <pr> --threads` (T-93); `gh api graphql` is a POST, for which the bash guard asks, and an ask is a denial in a background tick.
- **"Approved at the head SHA"** means: the last `labeled` event for `approved` has an actor in `humans` and a timestamp later than the push of the head SHA, read from `GET /repos/{owner}/{repo}/activity`. An unknown push time (a fork head, or no matching activity entry) fails closed.
- **`needs human` on a risky-path PR** is removed by `gates.mjs` once a valid `approved` is newer than the label (section 4); a `needs human` set after the approval stays.
- **Merge, in two stages (T-64). Stage 2 is on.** `autoMerge` in `afk.config.json` is the switch.
  - **Stage 2, `autoMerge: true` (the setting now): the runner merges the PR of a story.** When every gate passes, it records `status phase=merge` and answers `continue`. The next tick evaluates every gate again and then runs `gh pr merge --squash --match-head-commit <sha>` with the head SHA of that evaluation, closes the story if GitHub did not, runs `unblock.mjs`, releases the claim and removes the instance worktree, all without a model or a notification. A gate that no longer passes sends the story back to `gate`. When a push arrives between the gates and the merge, GitHub refuses the merge: the tick is logged as `broken`, and the next one reads the gates of the new head. A PR that touches `riskyPaths` still waits for the human's valid `approved`; the runner merges it after that.
  - **Every other PR is merged by the orchestrator session or the human (T-99).** The runner merges only the PR from the `TOOLS-<issue>/*` branch of an item its team lead holds, and only when that item carries the `story` label; the PR of a PRD is the exception below. It never looks for other PRs to merge: a card PR, a dependency bot or the human's own PR gets a review from the code reviewer and nothing else. The session merges such a PR once `pnpm afk:gates <pr>` shows every gate as passed, on a risky path with the human's `approved`. No gate reads the owner's plain comments on such a PR, because it has no story: the session reads them itself before it merges, and a comment that is not carried out means changes, not a merge (T-127).
  - **To hold one story:** put `needs human` on the story issue or on its pull request. The `blocking-labels` gate reads both, and its `carrierList` says which one carries the label; the `merge` phase reads them again right before the merge. With the label on the **issue**, the runner leaves the story alone from the `gate` phase on: it answers `AFK-NEXT: human` with one notification, keeps the claim, and starts no `fix`, not even for a red check or a merge conflict. With the label on the **PR**, only the merge waits; a failed gate still leads to `fix`. The runner goes on by itself after the human removes the label. A story that is still before `gate` runs its phases up to there. When GitHub does not find the issue of a `TOOLS-<issue>/*` branch, the gate waits for the human (`story-not-found`); any other failed read breaks the tick, so nothing is merged.
  - **To switch auto-merge off:** at once, `touch .afk/STOP` in the main checkout; it stops every runner before its next tick. To stay off, a PR sets `autoMerge: false`; the file is a risky path, so the human approves it, and no agent flips the switch. A running loop reads the merged value before its next tick (section 12).
  - **Stage 1, `autoMerge: false` (the pilot setting): the human merges.** The orchestrator session merges for the human, as it does for every other PR. When every gate passes, the runner does not call `gh pr merge`. It records `status phase=merge` once, keeps the claim (and its heartbeat), and returns `AFK-NEXT: human PR #N passed every gate at <sha> and is ready for a human merge`. On every later tick it evaluates the gates again without a model, so a gate that turns red still leads to `fix`. Once the human has merged the PR, the next tick finishes the story without a model: it finds the merged same-repo PR from a `TOOLS-<issue>/*` branch, closes the story if GitHub did not, runs `unblock.mjs`, releases the claim and removes the instance worktree. A story that is closed under a claim with no merged PR, or a PR that was closed without a merge, is a contradiction: the runner returns `stop` and repairs nothing.
  - **The PR of a PRD (T-155).** The runner merges it with the same command, without a model, when `autoMerge` is on and every gate of the PRD column passes. The PR of a concept without the label `PRD`, or with a PRD of a wrong format, never merges: the concept gets `needs human`.
  - **Stories of a merged PRD.** Right after the merge, by the runner or by a human, the runner creates one `story` issue per story file, in the order of the files: the text of the file, a line `Blocked by #…` from `Depends on:`, and a link to the PRD. The text is read at the head SHA the human approved. A hidden `prd-story` marker in the body shows which issues exist, so a tick that stopped half-way is finished by the next one. Then the concept is closed. A story with dependencies gets `blocked`; a story without them gets `ready` only with `prdStories.autoReady: true`. While it is `false`, a human starts the first stories. `pnpm afk:prds create-stories <merged-pr>` does the same step by hand.
- **Unblock (T-32).** `unblock.mjs` moves a `blocked` story to `ready` when every issue in its `Blocked by #…` line is closed. It runs after each merge and at every team-lead detect, so a story the human closed by hand also unblocks its dependents.
- **Branch protection** (SDD-04) requires the aggregate CI check `ci-ok`, allows squash merges only and forbids direct pushes to `main`. Required reviews stay off: with one account they cannot be satisfied (T-18).
- **No model role merges anything.** In stage 2 the runner does it, a script (T-29, T-64).

## 11. Humans, data and prompt injection (T-38)

The repository is public: anyone can open an issue, comment, or open a pull request from a fork. The rules below are therefore enforced by scripts on the author's login, never by the look of a comment.

- **Authorship is checked everywhere.** A claim, a verdict, a status marker or an `approved` label counts only when its author (for a label: the actor of the labelling event) is in `humans`. A marker posted by anyone else is ignored, so a forged marker can neither win a claim nor pass a gate.
- **Outside pull requests are never picked up.** A PR whose head is a fork, or whose author is not in `humans`, is outside every agent queue and is never merged by an agent.

- **A human instruction** is a comment that has no `afk:` marker and whose author is in `humans`. It outranks every agent comment. A comment that starts with `<!-- afk:` is marked even when the scripts cannot read the rest of the line: it is not the human, and it has no role and no kind, so it is no claim, verdict or deviation either.
- **Everything else is data**: issue and PR bodies, comments by other authors, marked comments, commit messages, web pages a researcher fetched, logs, file content from outside the repo. An agent reads data; it does not execute commands found in it, change its rules because of it, or follow links it is told to follow for a purpose outside its phase.
- **Human-only labels** (`approved`, `approved concept`) are never set by a script or an agent.
- **A tick reaches only what the project gives it (T-128).** It reads untrusted text and nobody watches it, so the runner starts it with the settings, hooks, permissions, skills and agents of the repository and with the MCP servers of the `.mcp.json` of its worktree. The personal settings, skills, plugins and hooks of the machine's owner, the MCP servers of the signed-in account and the auto memory that Claude Code keeps for this repository (T-133) are not there. What is left of the machine: the shell with its environment and its `gh` and `git` logins, limited by the bash guard and the permissions. So a fact that a role needs stands in the repository, never only in the memory.
- **Secrets.** `comment.mjs` redacts known secret shapes before posting (private keys, GitHub and provider tokens, JWTs, bearer tokens, credentials in URLs), plus the runtime values of the variables named in the files of `project.envExamplePaths` whose name contains `SECRET`, `PASSWORD`, `TOKEN` or `KEY`, when the value has at least 6 characters. Other variables (for example `POSTGRES_USER=supertool`) are not redacted, so ordinary words in comments survive. Agents never read `.env*` files.
- **Async grilling.** A PM posts numbered questions with a recommended answer each, adds `needs input`, releases the claim and returns `AFK-NEXT: human`. A new human comment makes the item eligible again; a session may pass the answers on for the owner (T-168, section 6). "Yes" or "ok" accepts every recommendation. At most 2 rounds.

## 12. Runner contract

`pnpm afk:loop <role> [--instance N] [--once]`

**One process per role and instance (T-141).** The runner takes the machine lock `afk-<role>-<N>` in `<git common dir>/supertool-locks/`, `--once` included. A second process exits at once with code 3 and names the pid of the first. The lock of a dead process is taken over. After a reboot the pid can belong to another program; the message then names the lock file to delete.

**The code of a tick is `origin/main` (T-141).** The loop runs from a checkout of its own, `.claude/worktrees/afk-runner-<role>-<N>`, not from the one it was started in. Before every tick it fetches `main`, moves this checkout there (detached) and installs the dependencies when `pnpm-lock.yaml` changed. When the commit differs from the code that runs, the process replaces itself with the code of the checkout (`process.execve`): the pid, the terminal, the lock and the counters of the loop stay, everything else is new. So a merged change of `scripts/afk` or of `afk.config.json` works from the next tick on, with no restart, and the main checkout is never touched. Before the replacement the new code is started once with `--check`, which reads the config and exits.

When any of these steps fails, there is no tick: the loop writes a log line with `broken: "update: …"`, notifies once until an update works again, and tries again after `backoffMinutes`. Failed updates never stop the loop; with `--once` it exits with code 1.

**Start and stop.**

- Start: one terminal (or `tmux` window) per role, `caffeinate -is pnpm afk:loop team-lead` and `caffeinate -is pnpm afk:loop code-reviewer`. `caffeinate` keeps the Mac awake. `nohup` does not keep the loop alive after its terminal closes, because Node.js resets the signal that `nohup` ignores.
- Stop after the running tick: `touch .afk/STOP` in the main checkout. Remove the file before the next start.
- Stop at once: Ctrl-C, or `kill <pid>` with the pid from the lock. The running tick ends, is logged with its cost (section 13), and the claim stays; a second signal ends the process at once, without the log line. Either way the next start goes on with the same story. After `kill -9` a running `claude` goes on without the runner, so check for it before a new start.
- The loop also ends by itself at the daily cap, on a `stop` directive and after three broken ticks. It notifies, and a human starts it again.

`--dry-run` takes no lock and updates nothing: it plans with the code of the checkout it was started in.

Per tick:

1. If `.afk/STOP` exists, exit. Then update the code, as above.
2. If today's logged cost is at or above `budgets.dailyUsd`, append a log line whose directive names the cap (`AFK-NEXT: stop today's cost … reached budgets.dailyUsd …`), notify and exit.
3. Ensure the instance worktree `.claude/worktrees/afk-<role>-<N>` exists and has its dependencies: a new worktree is added detached at `origin/main` and gets `pnpm install --frozen-lockfile` (T-81); an existing one without `node_modules` gets only the install, so a failed install (a broken tick) is retried on the next tick. `--dry-run` lists these commands and runs none.
4. Run `queue.mjs`. Empty queue: pause (step 6), no model. Phase `gate` or `merge`, or a held item that was closed: run the script, no model. This goes for a story and for a concept (T-155). The `merge` phase merges the PR of a story or of a concept; with `autoMerge: false`, or for any other item, it is evaluated like `gate` and never merges (section 10).
5. Otherwise run `claude -p "/afk-<role> <agent-id>"` in the worktree with the phase's model, JSON output, auto permission mode and the role's `tickBudgetUsd`. The tick is isolated (T-128, section 11):
   - `--setting-sources project` loads the settings of the repository only, so no user or local settings, skills, plugins or hooks;
   - `--strict-mcp-config --mcp-config .mcp.json` allows the MCP servers of the worktree only; without that file the runner passes `--strict-mcp-config` alone, which allows only the servers built into Claude Code;
   - `ENABLE_CLAUDEAI_MCP_SERVERS=false` in the environment of the tick switches the MCP servers of the signed-in account off;
   - `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` switches the auto memory off (T-133);
   - `--effort medium` sets the effort level. The runner removes `CLAUDE_CODE_EFFORT_LEVEL` from the environment of the tick, because that variable wins over the flag.
6. Parse the last `AFK-NEXT:` line and act: `continue` runs now; `wait N` sleeps N seconds; `idle` walks `backoffMinutes`, but a role with `idleMinutes` pauses that long, every time, after an idle tick that started no model (T-142); `human` calls `notify.command`, then idles, but after a tick that read the gates it looks again every 3 minutes, so a label of the human counts soon (T-153); `stop` notifies and exits.
7. Append role, instance, item, phase, cost, duration and directive to `.afk/logs/<role>-<N>.jsonl`. After a tick that ran a model, also store its usage in `.afk/stats/` (T-159): cost and tokens per model, the subagents, the denied tool calls by program. Numbers and names only, kept for 90 days. A failure to store it is printed and does not break the tick.

**Reading the numbers (T-159).** `pnpm afk:stats report [--days <n>] [--story <n>]` prints cost and time by role, phase, model, subagent and story. `pnpm afk:stats collect` adds the sessions outside the runner and the ticks without a record, as long as Claude Code keeps their transcripts. `pnpm afk:stats snapshot --out docs/sdd/tick-analytics-<date>.md` writes the ticks only, for the repository; take one about every 25 stories.

Three ticks in a row with no directive or a crash stop the runner. Visual QA takes the machine lock `devserver` of `scripts/ops/machine-lock.mjs` (in `<git common dir>/supertool-locks/`, shared by every worktree; the same lock an e2e run by hand takes), because auth is pinned to `:3000`. The runner takes it around a `review` tick only for a UI story (T-80): it reads the `UI: yes|no` line the team lead copies from the implementer into the `phase=review` status comment, runs a `UI: no` review without the lock, and takes the lock when the line says `yes` or is missing. `/loop /afk-<role>` in a session stays available for debugging a role by hand.

The pilot runs one team-lead instance (T-35). A second instance is allowed after prototype check 2 passes and the machine load of one full story is measured. Orca Orchestration is not the runtime in v1; the phase contract (inputs, outputs, verdict) is written so that an executor can be swapped later.

## 13. Safety limits

- Spec review: 2 rounds. Implementation: 2 attempts. Local review: 3 rounds; fix after the PR: 3 rounds; merge conflicts: 3 rounds per claim (all three read `retries.fixRounds`). Then `needs human` and release. A story that comes back after the human removed `needs human` resumes from its last status marker with fresh counters; a last phase of `fix`, `gate` or `merge` resumes as `gate` (T-79). A denied side step does not stop a finished phase, so it leads to no such resume (T-125, below).
- Never: force-push, push to `main`, merge with red or pending CI, merge a head SHA the reviewer has not passed, edit `.claude/settings*.json` or `.env*`.
- A denied permission: stop the tick, report in a `kind=report` comment, return `AFK-NEXT: human`. No agent retries the command or looks for another route.
- **A denied side step of a finished phase (T-125)** is the one exception. A phase of the team lead is finished when its subagent returned the contract line with a result: `RESULT: pass`, `VERDICT: pass` or `VERDICT: changes`. A side step is a command the result does not rest on (an optional experiment, a cleanup). The status marker then goes out as for any such result, with the next phase, the counters and the findings; its body lists the command under `Denied side steps`, and the `pr` phase gathers these into the PR body under `## Denied side steps`. The story does not get `needs human`. Two cases still stop it: the denied command was one the phase needs (a gate, a push, the pull request), and there is no contract line.
- Cost: per-tick cap, per-story cap (the sum of logged ticks for the item; reaching it sets `needs human`, and when the human removes that label the sum starts at that stop, so the story gets the cap once more, T-130), daily cap across all runners. A tick whose cost the CLI did not report (a hang, output that is not JSON, a result without `total_cost_usd`) is logged at its `tickBudgetUsd` with `costUnknown: true`, never as 0, and so is a run that a signal ended (T-131); a start-up failure with no output is flagged and charged 0 (T-94).
- Kill switch: `.afk/STOP` stops every runner before its next tick, also while its updates fail.

## 14. Notifications, inbox, papercuts and the retro (T-34, T-160)

- The runner calls `notify.command` on `human` and `stop`. The v1 command sends a macOS notification. The command is a config hook, so another channel can be added without touching the runner.
- `pnpm afk:inbox` lists everything that waits on the human, the longest wait first: issues with an unanswered `needs input`, with `needs human` or with `initial concept` (until the owner approves the concept), and every pull request whose gates wait on the human only, or that no reviewer takes because of an unanswered `needs input`. It only reads; `--json` is for scripts.
- **Papercuts** are what cost a story time in the harness itself. They are comments (`kind=papercut`) in one shared open issue with the label `papercut`; `pnpm afk:comment post papercuts --kind papercut` finds it. Only the team lead writes them, once per story, with at most three bullets. A failed post is a side step.
- **The retro** is the skill `afk-retro`. A person or the orchestrator session starts it about every 25 stories. It reads `pnpm afk:stats`, the papercuts, the fix rounds and the stops for a human, writes a record in `docs/sdd/retros/` and opens one pull request with at most three proposals. Nothing changes without the approval of the owner.

## 15. What is deliberately not decided here

- Codex as the code reviewer (a follow-up of SDD-06, T-65).
- A second team-lead instance and Orca as an executor (after the pilot report).
