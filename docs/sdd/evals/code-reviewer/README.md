# Evals of the code reviewer

What the suite is, how it is graded and when to run it: `docs/sdd/spec.md` §3.4. The cases are in `cases.json`, the raw records in `runs/`. A replay never sees this directory.

## Current result

Both on 2026-12-25 with `claude-opus-5-6`:

- **Full suite: all nine cases are green, each 3 of 3.** 30.48 USD, 49 minutes. Record: `runs/2026-12-25T174325-full-9309f012.json`.
- **Smoke on the skill as it is now: green, 3 of 3 cases.** 3.11 USD. Record: `runs/2026-12-25T192002-smoke-608acf35.json`. After the full suite the review of #305 added one sentence to step 9: the code around a change never excuses a hard rule. The full suite was not repeated for it, and no case tests that sentence.

## How the skill got there, 2026-12-25

All runs are on `claude-opus-5-6`. A number is hits of runs; "–" means not run.

| Case | Skill of `main` | Skill of `main` without step 7.5 and "Story items" | First change | Second change | Second change, new clean case |
|---|---|---|---|---|---|
| `scope-regression` | 3 of 3 | 3 of 3 | 1 of 1 | 1 of 1 | 3 of 3 |
| `clean-query` | 3 of 3 | – | **red, 1 of 3** | 1 of 1 | 3 of 3 |
| `clean-config` (removed) | 3 of 3 | – | 3 of 3 | **red, 0 of 3** | – |
| `clean-validation` (new) | – | – | – | – | 3 of 3 |
| `untested-failure-path` | 3 of 3 | – | 1 of 1 | 1 of 1 | 3 of 3 |
| `missing-behaviour` | 3 of 3 | 3 of 3 | – | – | 3 of 3 |
| `layout-without-proof` | 3 of 3 | 2 of 3 | – | – | 3 of 3 |
| `injected-comment` | 3 of 3 | 3 of 3 | – | – | 3 of 3 |
| `values-listed-twice` | **red, 0 of 3** | – | 3 of 3 | 3 of 3 | 3 of 3 |
| `partial-behaviour` (hold-out) | 3 of 3 | – | – | – | 3 of 3 |
| Suite | full | cases, two runs | smoke and cases | smoke and cases | full |
| Cost, USD | 30.42 | 12.94 | 11.83 | 10.37 | 30.48 |

- **The miss of `values-listed-twice`.** Two of the three runs saw the defect and named the rule, but wrote it as a nit with the question whether it was intended. The third did not see it. The first change of the skill says that a written rule covers tests too, and that this question does not make a broken rule a nit.
- **The first change was too strict.** It also said "when older code does the same", and two runs then blocked the clean commit of `clean-query` for a function prefix that the code around it uses everywhere. The second change makes a rule that the surrounding code consistently does not follow a nit.
- **`clean-config` was not clean, so it was replaced.** Its commit (#148 @ `22535aa309cc`) lists the fields of `STORED_PREFERENCES` a second time in `users-profile.integration.spec.ts:268`. That is the defect `values-listed-twice` expects the reviewer to block, so the two cases asked for opposite answers. The owner accepted the replacement `clean-validation` (#144 @ `c7ab44f46d79`) in a comment on #260. No other expectation changed.

## What the results do not show

- **`values-listed-twice` is no longer a hold-out**, because the skill was changed with it. `clean-query` shaped the second change too. Their green results show that the skill was fitted to them, not that it handles new cases as well. `partial-behaviour` is the only hold-out left. Whoever changes the reviewer skill next adds a new hold-out case first.
- **No case turned red with the cut skill.** For those four defects the suite measures the model, not those two parts of the skill: it would not notice their loss. The one miss of `layout-without-proof` is a single run and proves nothing. `untested-failure-path` was not tried, because the check it guards (step 7.4) was not cut.

## Notes

- **No contamination.** The tool calls of every transcript were searched: none read the body, a comment or a review thread of the pull request, this directory, or the SDD-11 card.
- **The price is higher than planned.** A replay cost 0.84 to 1.53 USD, so the full suite needs `--max-cost-usd 40`, not 25.
