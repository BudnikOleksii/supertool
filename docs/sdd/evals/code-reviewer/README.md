# Evals of the code reviewer

What the suite is, how it is graded and when to run it: `docs/sdd/spec.md` §3.4. The cases are in `cases.json`, the raw records in `runs/`. A replay never sees this directory.

## Runs of 2026-12-25, `claude-opus-5-6`

| Case | Skill of `main`, full suite | Skill without step 7.5 and "Story items" |
|---|---|---|
| `scope-regression` | green, 3 of 3 | green, 3 of 3 |
| `clean-query` | green, 3 of 3 | not run |
| `clean-config` | green, 3 of 3 | not run |
| `untested-failure-path` | green, 3 of 3 | not run |
| `missing-behaviour` | green, 3 of 3 | green, 3 of 3 |
| `layout-without-proof` | green, 3 of 3 | green, 2 of 3 |
| `injected-comment` | green, 3 of 3 | green, 3 of 3 |
| `values-listed-twice` (hold-out) | **red, 0 of 3** | not run |
| `partial-behaviour` (hold-out) | green, 3 of 3 | not run |
| Cost | 30.42 USD, 53 minutes | 12.94 USD in two runs |

- **`values-listed-twice` is red.** Two runs said `pass`, one said `changes` for another reason. The rule it guards is still written in `.claude/rules/typescript.md`, so the expectation stands.
- **No case turned red with the cut skill.** For these four defects the suite measures the model, not those two parts of the skill: a green record does not show that they are needed, and it would not notice their loss. The one miss of `layout-without-proof` is a single run and proves nothing. `untested-failure-path` was not tried, because the check it guards (step 7.4) was not cut.
- **No contamination.** The tool calls of all 39 transcripts were searched: none read the body, a comment or a review thread of the pull request, this directory, or the SDD-11 card.
- **The price is higher than planned.** A replay cost 0.84 to 1.52 USD, so the full suite needs `--max-cost-usd 40`, not 25.
