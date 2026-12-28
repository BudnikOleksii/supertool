# Tick analytics — 2026-12-28

Ticks from 2026-12-20 to 2026-12-28: 640, 710.97 USD. Times are UTC.

`~` is an estimated cost: the share of the subagent in the tokens of its model, or a model without a known price. `?` is a cost that was not reported: a tick then counts at its budget, the most it may cost, and anything else as 0. A story claimed before the period counts from its first tick in it.

Written by `pnpm afk:stats snapshot` (T-159), except this section.

## Observations

- **The code reviewer is the most expensive single step:** 296 of 711 USD, 1.22 USD per tick on Opus 5.6. It reviews every pull request, not only those of the stories.
- **The move off Fable paid for itself.** An implement tick costs 72 % less than on 2026-12-21 and a spec tick 49 % less. The baseline is two stories, so read the direction and not the percent.
- **About a third of the spec, spec-review and review phases is not the subagent.** The subagents took 155 of 227 USD of these phases on Opus 5.6. The rest is the session that starts them, on the same model. It is the first candidate for a trial of a cheaper model.
- **Every one of the four big phases of the team lead is over 15 % of its cost** (implement 31 %, spec 22 %, review 19 %, spec-review 17 %, with the ticks on the older models), so rule 5 of T-159 allows a trial of each.
- **A stop for a human costs time, not money.** In the median story without a stop a tick ran for 85 % of the time from the claim to the merge (31 stories), and in the median story with one for 67 % (20 stories).

## By role, phase and model

| Role | Phase | Model | Ticks | USD | Share | USD per tick | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| code-reviewer | review | claude-opus-5-6 | 225 | 274.70 | 39 % | 1.22 | 371.6 |
| team-lead | implement | claude-opus-5-6 | 55 | 110.40 | 16 % | 2.01 | 678.6 |
| team-lead | spec | claude-opus-5-6 | 62 | 85.43 | 12 % | 1.38 | 213.7 |
| team-lead | review | claude-opus-5-6 | 49 | 74.59 | 10 % | 1.52 | 298.7 |
| team-lead | spec-review | claude-opus-5-6 | 63 | 66.84 | 9 % | 1.06 | 106.1 |
| code-reviewer | review | claude-opus-5-5 | 30 | 21.76 | 3 % | 0.73 | 41.8 |
| team-lead | claim | claude-sonnet-5-6 | 72 | 15.73 | 2 % | 0.22 | 53.7 |
| team-lead | implement | claude-fable-5-2 | 2 | 14.23 | 2 % | 7.12 | 44.5 |
| team-lead | pr | claude-sonnet-5-6 | 49 | 12.81 | 2 % | 0.26 | 47.4 |
| team-lead | fix | claude-opus-5-6 | 11 | 12.49 | 2 % | 1.14 | 78.3 |
| team-lead | spec | claude-fable-5-2 | 2 | 5.42 | 1 % | 2.71 | 6.1 |
| team-lead | review | claude-opus-5-5 | 2 | 3.49 | 0 % | 1.74 | 20.7 |
| prd-reviewer | — | claude-opus-5-6 | 3 | 2.81 | 0 % | 0.94 | 4.9 |
| team-lead | spec-review | claude-opus-5-5 | 2 | 1.93 | 0 % | 0.96 | 2.7 |
| team-lead | fix | claude-fable-5-2 | 1 | 1.92 | 0 % | 1.92 | 6.3 |
| product-manager | write | claude-opus-5-6 | 1 | 1.71 | 0 % | 1.71 | 3.9 |
| product-manager | — | claude-opus-5-6 | 2 | 1.40 | 0 % | 0.70 | 3.0 |
| team-lead | claim | claude-sonnet-5-5 | 4 | 1.29 | 0 % | 0.32 | 3.6 |
| product-manager | fix | claude-opus-5-6 | 2 | 1.28 | 0 % | 0.64 | 2.1 |
| team-lead | pr | claude-sonnet-5-5 | 3 | 0.73 | 0 % | 0.24 | 1.7 |

## By model, tokens in millions

| Model | USD | Input | Output | Cache read | Cache write |
| --- | --- | --- | --- | --- | --- |
| claude-opus-5-6 | 631.59 | 0.01 | 5.66 | 471.13 | 64.45 |
| claude-sonnet-5-6 | 28.54 | 0.00 | 0.28 | 53.80 | 5.09 |
| claude-opus-5-5 | 27.18 | 0.00 | 0.22 | 28.94 | 2.29 |
| claude-fable-5-2 | 21.57 | 0.00 | 0.13 | 13.03 | 1.20 |
| claude-sonnet-5-5 | 2.03 | 0.00 | 0.01 | 2.93 | 0.42 |
| claude-haiku-5-5 | 0.07 | 0.19 | 0.02 | 0.15 | 0.13 |

## By subagent

| Subagent | Model | Runs | USD | USD per run | Minutes |
| --- | --- | --- | --- | --- | --- |
| afk-implementer | claude-opus-5-6 | 66 | ~ 104.14 | ~ 1.58 | 711.1 |
| afk-spec-writer | claude-opus-5-6 | 62 | ~ 60.49 | ~ 0.98 | 176.9 |
| afk-reviewer | claude-opus-5-6 | 49 | ~ 52.88 | ~ 1.08 | 270.0 |
| afk-spec-reviewer | claude-opus-5-6 | 63 | ~ 41.34 | ~ 0.66 | 73.9 |
| afk-implementer | claude-fable-5-2 | 3 | ~ 13.42 | ~ 4.47 | 48.7 |
| afk-spec-writer | claude-fable-5-2 | 2 | ~ 3.09 | ~ 1.54 | 4.9 |
| afk-reviewer | claude-opus-5-5 | 2 | ~ 2.52 | ~ 1.26 | 19.6 |
| afk-spec-reviewer | claude-opus-5-5 | 2 | ~ 0.99 | ~ 0.50 | 1.8 |
| afk-reviewer | claude-sonnet-5-5 | 1 | ~ 0.22 | ~ 0.22 | 0.9 |
| web-fetch | claude-haiku-5-5 | 3 | ~ 0.03 | ~ 0.01 | 1.2 |

## By story

| Story | PR | Team lead USD | Reviewer USD | Fix rounds | Stops for a human | Hours, claim to merge | Of them a tick ran |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #104 | #113 | 17.49 | 1.01 | 0 | 1 | 1.7 | 47 % |
| #111 | #120 | 10.45 | 1.74 | 1 | 2 | — | — |
| #123 | #133 | 9.98 | 1.93 | 0 | 1 | 4.4 | 17 % |
| #135 | #137 | 11.33 | 2.36 | 1 | 2 | 1.4 | 66 % |
| #138 | #142 | 5.50 | 1.14 | 0 | 0 | 0.6 | 74 % |
| #143 | #144 | 7.98 | 0.73 | 0 | 0 | 0.6 | 76 % |
| #145 | #148 | 7.05 | 1.07 | 0 | 0 | 0.7 | 78 % |
| #149 | #150 | 9.42 | 1.13 | 0 | 0 | 0.9 | 80 % |
| #152 | #156 | 10.54 | 1.98 | 0 | 1 | 0.8 | 75 % |
| #157 | #161 | 7.55 | 1.56 | 1 | 0 | 0.8 | 77 % |
| #162 | #166 | 11.05 | 1.12 | 0 | 3 | 1.0 | 67 % |
| #168 | — | 6.75 | 0.00 | 0 | 1 | — | — |
| #176 | #181 | 6.86 | 0.92 | 0 | 0 | 0.9 | 41 % |
| #184 | #186 | 7.64 | 1.40 | 0 | 1 | 0.7 | 82 % |
| #187 | #191 | 10.72 | 1.43 | 0 | 3 | 1.0 | 83 % |
| #193 | #197 | 10.28 | 1.11 | 0 | 1 | 4.6 | 20 % |
| #198 | #204 | 8.58 | 1.04 | 0 | 1 | 0.8 | 69 % |
| #206 | #211 | 9.80 | 0.86 | 0 | 3 | 1.1 | 35 % |
| #207 | #210 | 5.68 | 1.01 | 0 | 1 | 0.5 | 78 % |
| #213 | #214 | 9.46 | 4.25 | 1 | 1 | 2.6 | 23 % |
| #223 | #224 | 4.16 | 0.86 | 0 | 0 | 0.4 | 55 % |
| #225 | #226 | 7.12 | 1.27 | 0 | 0 | 0.4 | 77 % |
| #227 | #228 | 5.29 | 0.97 | 0 | 0 | 0.4 | 76 % |
| #230 | #231 | 9.48 | 2.82 | 1 | 1 | 1.5 | 36 % |
| #232 | #233 | 6.53 | 0.75 | 0 | 0 | 0.4 | 73 % |
| #295 | #297 | 4.68 | 0.78 | 0 | 0 | 0.4 | 89 % |
| #296 | #298 | 5.18 | 0.92 | 0 | 1 | 0.4 | 68 % |
| #299 | #302 | 5.15 | 0.90 | 0 | 0 | 0.4 | 90 % |
| #300 | #303 | 4.48 | 0.92 | 0 | 0 | 0.3 | 87 % |
| #301 | #304 | 5.98 | 1.33 | 0 | 0 | 0.5 | 92 % |
| #314 | #318 | 3.90 | 0.79 | 0 | 0 | 0.3 | 86 % |
| #315 | #321 | 5.10 | 1.40 | 0 | 0 | 0.5 | 83 % |
| #316 | #323 | 3.39 | 0.86 | 0 | 0 | 0.3 | 87 % |
| #317 | #330 | 4.59 | 1.14 | 0 | 0 | 0.4 | 74 % |
| #325 | #333 | 11.42 | 1.83 | 0 | 0 | 0.9 | 90 % |
| #326 | #335 | 7.27 | 1.38 | 0 | 0 | 0.6 | 95 % |
| #327 | #338 | 6.63 | 1.19 | 0 | 0 | 0.8 | 89 % |
| #328 | #346 | 5.84 | 0.83 | 0 | 0 | 0.7 | 90 % |
| #337 | #347 | 9.35 | 1.52 | 0 | 0 | 1.0 | 91 % |
| #340 | #348 | 8.99 | 1.47 | 0 | 0 | 0.7 | 85 % |
| #341 | #349 | 8.43 | 1.67 | 0 | 1 | 0.8 | 72 % |
| #342 | #353 | 7.36 | 2.62 | 1 | 0 | 0.9 | 83 % |
| #343 | #354 | 6.14 | 2.61 | 1 | 0 | 0.6 | 90 % |
| #344 | #355 | 5.04 | 1.15 | 0 | 1 | 0.5 | 67 % |
| #345 | #356 | 8.94 | 3.41 | 1 | 0 | 0.7 | 85 % |
| #350 | #357 | 7.53 | 1.24 | 0 | 0 | 19.3 | 3 % |
| #351 | #359 | 3.92 | 0.99 | 0 | 0 | 0.3 | 88 % |
| #352 | #361 | 5.30 | 2.03 | 1 | 2 | 0.8 | 47 % |
| #369 | #380 | 8.88 | 3.47 | 1 | 2 | 1.1 | 71 % |
| #370 | #383 | 6.28 | 1.07 | 0 | 0 | 0.6 | 85 % |
| #371 | #384 | 14.72 | 3.50 | 1 | 3 | 3.0 | 30 % |
| #372 | #385 | 8.27 | 2.92 | 1 | 0 | 0.9 | 60 % |
| #373 | #387 | 7.67 | 1.75 | 0 | 1 | 0.8 | 64 % |
| #374 | — | 0.17 | 0.00 | 0 | 0 | — | — |

## Denied tool calls

| Tool | Program | Count |
| --- | --- | --- |
| Bash | git | 19 |
| Bash | docker | 6 |
| Bash | cat | 5 |
| Bash | python3 | 4 |
| Bash | gh | 4 |
| Bash | for | 3 |
| Bash | rm | 3 |
| Bash | grep | 3 |
| Bash | export | 3 |
| Bash | set | 2 |
| Bash | mkdir | 1 |
| Bash | echo | 1 |
| Bash | find | 1 |
| Bash | sed | 1 |
| Bash | ls | 1 |
| Bash | kill | 1 |

## Team lead against 2026-12-21, per tick

| Phase | Model then | Model now | USD then | USD now | Change | Minutes then | Minutes now | Ticks now |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| claim | claude-sonnet-5-5 | claude-sonnet-5-5, claude-sonnet-5-6 | 0.24 | 0.22 | -9 % | 0.7 | 0.8 | 74 |
| spec | claude-fable-5-2 | claude-opus-5-6 | 2.71 | 1.38 | -49 % | 3.0 | 3.4 | 62 |
| spec-review | claude-opus-5-5 | claude-opus-5-6 | 0.96 | 1.06 | +10 % | 1.4 | 1.7 | 63 |
| implement | claude-fable-5-2 | claude-opus-5-6 | 7.12 | 2.01 | -72 % | 22.3 | 12.3 | 55 |
| review | claude-opus-5-5 | claude-opus-5-6 | 1.75 | 1.52 | -13 % | 10.3 | 6.1 | 49 |
| pr | claude-sonnet-5-5 | claude-sonnet-5-5, claude-sonnet-5-6 | 0.23 | 0.26 | +11 % | 0.6 | 1.0 | 50 |
| fix | claude-fable-5-2 | claude-opus-5-6 | 1.92 | 1.14 | -41 % | 6.3 | 7.1 | 11 |
