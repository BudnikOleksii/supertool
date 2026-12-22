# Automation backlog

Ideas for the afk setup, collected on 2026-12-22 from public workshop material (sources at the end) and checked against [spec.md](spec.md), the code and the pilot logs. This is a list of candidates, not a contract: an item becomes real through a card, a story or an entry in [decisions.md](../modernization/decisions.md).

## Direction (owner, 2026-12-22)

- **Less owner involvement, not more.** Automate everything that can be automated.
- supertool is a test app for now, so the cost of a mistake is small. Speed of iteration matters more than a manual check.
- Risk is lowered by strong automatic gates and by the architecture, not by more approvals.

A new idea is judged by this: does it remove a manual step, or make a gate strong enough to remove one?

## Next: stronger gates

| # | Idea | Why | Where |
|---|---|---|---|
| 1 | The code reviewer gives every acceptance criterion a status: `done`, `partial`, `missing` or `unclear`, with `file:line`. Requirements that could not be read mean no verdict. | "Spec match" is one table row today, so a missing criterion is easy to overlook. This is the gate that replaces the owner's reading of a PR. | `afk-code-reviewer` skill |
| 2 | The two reviewer subagents lose the `Agent` tool. | `Edit` and `Write` are denied to them, but a subagent they start could write. `Bash` can still write, so this narrows the gap and does not close it. | `.claude/agents/afk-reviewer.md`, `afk-spec-reviewer.md` |
| 3 | A report per story: cost, tokens, time, fix rounds, each `needs human` with its reason. | Shows which manual steps are left and what they cost. | AI-10 |
| 4 | Evals for the code reviewer, first cases from real PRs (#120, #136, #137) plus a clean PR where the right answer is "nothing". | The reviewer is the main gate once nobody reads the PR; a changed line in its skill must not weaken it unnoticed. | new card |

## Next: fewer manual steps

Each of these changes a decision, so each needs one yes from the owner, once.

| # | Idea | What it removes | Condition |
|---|---|---|---|
| 5 | Switch on `autoMerge: true` (stage 2 of T-64). | The merge step of every story outside the risky paths. | Item 1 is in place. |
| 6 | Take `packages/shared/src/generated/**` out of `riskyPaths`. | The approval of PRs like #156, where the generated client was the only risky path. | None: the `client-drift` job already proves that the client matches the API. |
| 7 | Skip `spec-review` for stories with `No behaviour change`. | One paid phase, no manual step. | Try it on a few stories. In the pilot the phase found no must-fix in the three such stories (#104, #135, #149), but found real ones in #143 and #152. |

## Future base: DevDigest

The owner wants to build on [DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest/tree/full-functionality), a local AI pull-request reviewer, adapted to our needs (2026-12-22). The base is the branch `full-functionality`. The form is not decided yet, and nothing starts before that decision.

What it has that afk does not:

| Part | What it does | Use for afk |
|---|---|---|
| `.claude/agents/plan-verifier.md` | Checks an implementation against its plan, item by item: `DONE`, `PARTIAL`, `MISSING`, `CONTRADICTED`, with evidence | Direct input for item 1 above |
| `reviewer-core/` | A pure engine, diff → prompt → model → findings. Code drops a finding that cites no real line of the diff and computes the score | A verdict computed by code, not by the model |
| `evals/` | Tests of skills, agents and the workflow | Item 4 above |
| `agent-runner/` | Runs the review in CI | Later |
| `client/`, `server/` | The web studio (Next.js, Fastify, Postgres) | Only if it becomes a tool of its own |

State of the repositories on 2026-12-22:

- `main` is a course starter. `full-functionality` is the complete version, 190 commits ahead of it, last commit 2026-11-21. The old address `burnjohn/dev-digest` redirects to the same repository.
- [tetiana-taranushchenko/dev-digest](https://github.com/tetiana-taranushchenko/dev-digest) is a separate copy with its own development, last commit 2026-09-03 on the unmerged branch `lesson-06-lab-finish`. It is a source of ideas only: its `implement-plan` skill has a fix loop that stops as "stuck" when the findings stop shrinking. GitHub detects no licence there, so no code is taken from it.

To decide first:

1. The form: ideas for the afk reviewer only, an engine of our own, a new tool in supertool, or a separate repository.
2. Code or ideas. Hard rule 7 of the root `AGENTS.md` forbids copying from a reference repository, so code needs an owner exception. The MIT licence file is on `main` and missing on `full-functionality`; a copy has to carry the notice.
3. Timing. T-67 allows no new product feature before ARCH-10. Does a developer tool fall under it?
4. The model provider. The engine calls an API with a key (OpenRouter); afk runs `claude -p`.
5. Missing criteria. They have no line in the diff, so a filter by diff line must not drop them.

Suggested order: take the statuses of `plan-verifier` into item 1, then decide about the engine from the results.

## Parked

**Widen `riskyPaths` to the other guard rails.** Not now (owner, 2026-12-22): it adds approvals, which is against the direction above.

- What is outside the list today: `scripts/ops/**` (the bash guard and the pre-push checks), `.husky/**`, `packages/lint-config/**`, `.oxlintrc.json`, `turbo.json`, the root `package.json`.
- What it means: a PR that weakens a check there needs no `approved`. The code reviewer still treats a weakened guard as a must-fix.
- Come back to it when the app holds real data or becomes public, or when a weakened gate reaches `main`.
- Automatic alternative, which fits the direction better: a CI check that fails when a PR removes a gate (a deleted test, a raised lint limit, a dropped CI job).

**A technical limit on the `approved` label.** Agents and the owner share one GitHub account (T-18), and the gate checks the login, so "human only" is a rule and not a barrier. A separate bot account would close it. Come back to it together with the item above.

**Later:** a review by another model (the follow-up of SDD-06), an audit of the living specs against the code (SDD-09, SDD-10), role memory (SDD-10), a "stuck" exit from the fix loop (no pilot story has needed a second fix round after its PR).

## Not taken

| Idea | Reason |
|---|---|
| Base commit recorded at the start of a story | Every story has its own branch from `main`. |
| A `decisions.md` per change and a PR brief | `design.md`, the PR body and its deviation checklist cover it. |
| A tag around untrusted text | Scripts already check marker and author; the agent reads comments itself through `gh`, so a script cannot wrap them. |
| Protection against a false green in the gate scripts | CI runs the checks again on the head SHA. |

## Pilot numbers behind this list

Team-lead ticks of 2026-12-22, from the runner logs: 64.65 USD, of which `spec` and `spec-review` are 42 % and the local `review` is 24 %. The seven stories finished that day cost 8.83 USD each on average, without the code reviewer. The local review sent one of the seven back (#123); the code reviewer then found a must-fix in one more (#135, PR #137).

## Sources

- [Jarvis](https://github.com/burnjohn/jarvis-agent)
- [evals-workshop](https://github.com/burnjohn/evals-workshop)
- [AI code review talk](https://burnjohn.github.io/ai-code-reviewer-workshop/talk/)
- [DevDigest](https://github.com/ai-agentic-engineering-neo/dev-digest/tree/full-functionality)
