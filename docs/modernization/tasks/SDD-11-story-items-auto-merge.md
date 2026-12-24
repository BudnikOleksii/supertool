---
id: SDD-11
title: Story items with a computed verdict, then auto-merge
workstream: WS4
status: done
depends_on: [SDD-06]
touches: [.claude/skills/afk-*/, .claude/agents/afk-*.md, .claude/settings.json, scripts/afk/, afk.config.json, docs/sdd/spec.md]
size: M
human_gate: true
---
## Goal
The code reviewer's verdict can replace the owner's reading of a story PR, so the runner may merge it (stage 2 of T-64).

## Context
- Owner's direction, 2026-12-22: less owner involvement; risk is lowered by strong gates and by the architecture, not by more approvals.
- On the first ten story PRs (#113 to #161) the reviewer gave 14 verdicts, and "Spec match" said `ok` in each. In six of the ten a criterion was not met as written, and the reviewer knew it: it stood under the nits. #113, #133 and #137: the criterion could not be met as written. #120 and #161: text missing in the PR body. #150: met in part, and the PR said so.
- None of the six was a defect of the code. Blocking on every unmet criterion would have sent them into fix rounds, and three of them no fix could close.
- A verdict was given once per head SHA, so a finding that only an edit of the PR body can fix would have failed the gate until the fix rounds ran out. Read from the code; it did not happen live.
- Decision: T-120. Contract: `docs/sdd/spec.md` §3.4.

## Scope
Four pull requests, in this order. Each touches `riskyPaths`, so each needs the owner's `approved`.

| Part | What | Status |
|---|---|---|
| 11a | Story items, the computed verdict, deviations on the story, the requirements version, the replay of past PRs | done (#164) |
| 11b | Remove `proposal.md` from the change folder: it retells the issue. `No behaviour change` moves to `tasks.md`, the story candidates go to the status comment (they are copied there today). The comments of the orchestrator get a marker. Decision: T-123 | done (#178) |
| 11c | The runner sees a merge conflict and sends the story to `fix`, which merges `main` (finding 4 in the SDD-05 card). Before it, no CI run started on such a PR and the gate waited for ever. Decision: T-124 | done (#179) |
| 11d | `autoMerge: true`: the runner merges a story PR once every gate passes. More gate files are risky paths, and `needs human` or `needs input` on the story holds the merge | done (#202) |

**Condition for 11d:** the replay below gives the expected verdicts, 11c is merged, and one live story that changes code passed with item statuses that nobody had to correct. #168 (PR #172) was the first live story and passed so, but all its behaviours are CI configuration; the owner asked for one more (2026-12-22).

Out of scope: statuses in the local `afk-reviewer` (it already checks the story, and a late finding costs less than a second `implement` round); evals of the reviewer as a permanent suite; the PM role (SDD-07).

## Replay of past pull requests (11a)
One run per case with `/afk-code-reviewer code-reviewer-1 --replay <pr> <sha>`; nothing is posted.

Run on 2026-12-22 with `claude-opus-5-6`: 4.88 USD for the four. **Two of the four were as expected.** The second run is below the notes.

| Case | Expected | Result |
|---|---|---|
| #148 as merged (`22535aa`) | `pass` | `pass`, all 10 items `done` |
| #148 without behaviour 2 (a local commit) | `changes`, the item `missing` or `partial` | `changes`: `B2` `missing`, `A1` and `A5` `partial`. Weaker than it looks: the message of the local commit named the gap |
| #120, first head `b03601a` | `pass`: only text is missing in the PR body | **`changes`**: `B4` `partial` |
| #137, first head `eb0355e` | `changes`: a failure path has no test | `changes`, **for other reasons**: `B1` and `A1` `partial`. The missing test was not reported |

- **#120: the expectation was wrong.** The story says `name` never has double spaces from the two fields. `firstName: "Ann  Marie"` keeps its double space, and a stored last name `" Smith"` gives `"Anna  Smith"` (both run against the code, which is the same on `main`). The team lead narrowed the behaviour to surrounding whitespace on purpose and wrote so in a status comment for the spec reviewer and in `proposal.md`, but never put it to the owner as a deviation. Under T-120 that is a deviation comment on `B4`, and it waits on the owner.
- **#137: `B1` is a real gap, and the old finding was missed.** With `{}` in `en` and no such file in `uk` the script says only that the `uk` file is missing (run; the same on `main`). The first review of this commit had found that no test covers an unreadable switcher constant; the replay wrote "the constant reader fails closed" and named no test. One run does not show why. Check 4 of the skill now says that the items do not replace it and asks for the test behind such a claim.
- Both extra gaps are edge cases against the exact words of a behaviour. The old reviews passed them, so stories will get more fix rounds than before. The owner decided to keep it so (2026-12-22): the reviewer reads a behaviour to the letter.
- The script folded double spaces in the table of items, which hid the defect of #120 there. Fixed with a test.

**Second run**, the same day with the sharpened skill: 2.44 USD for the two. Both verdicts are as expected.

| Case | Expected | Result |
|---|---|---|
| #148 without behaviour 2, under the commit message of the PR | `changes`, the item `missing` or `partial` | `changes`: `B2` `missing`, `B3`, `A1` and `A5` `partial`. Nothing it read named the gap |
| #137, first head `eb0355e` | `changes`: a failure path has no test | `changes`: the missing test is reported, and `A1` is `partial` |

- **#137 is weaker evidence than it looks.** The PR body is newer than the commit and says that tests for an unreadable constants file came in a fix round. The first run read the same body and missed the gap, so the hint alone does not explain the finding, but one run cannot separate the two.
- **The reviewer is not stable on edge cases.** The first run found the gap in `B1` of #137 (`{}` next to an absent file), the second called the same code `done`. A `done` is a judgement of one run, not a proof.
- With the corrected expectation for #120 (`changes`, set after its result was checked against the code) all four verdicts are as expected. For 11d that leaves 11c and the live story.

**Third run**, 2026-12-23, with the skill of 11b (a replay reads nothing newer than the commit): 2.64 USD for the two. Both verdicts are as expected. The logs of both runs show that the PR body was not read.

| Case | Expected | Result |
|---|---|---|
| #137, first head `eb0355e` | `changes`: a failure path has no test | `changes`: the missing test is the only must-fix, all 8 items `done` (1.24 USD) |
| #148 as merged (`22535aa`) | `pass` | `pass`, all 10 items `done` (1.40 USD) |

- **#137 no longer rests on the PR body.** The finding came from the code, the tests and the claim "It fails closed" in `design.md`. It is still not an independent case: check 4 of the skill got its wording in 11a from this very miss.
- **The edge case in `B1` of #137 was missed again** (`{}` next to an absent file): one run of three found it.

## Acceptance criteria
- Every item of a story has a status in the review comment, and a review that leaves one out is refused.
- The verdict on a story PR is computed by the script; a blocking status never goes with `pass`.
- The replay gives the expected verdict in all four cases.
- An edit of the story after the verdict brings the reviewer back to the same head.
- With `autoMerge: true` one story merges without the owner. **Met by #206 (PR #211):** 12 of 12 items `done`, merged by the runner on 2026-12-23.

## Verification
`pnpm turbo run test --filter=@supertool/afk --force`, `pnpm lint --force`, `pnpm fmt:check`, `pnpm type-check --force`, `pnpm afk:specs check`.

## Follow-ups
- The hidden JSON of the review comment is the data source for a later review app; how to build that app is still to be discussed.
- `scripts/afk/**` was not linted; DEBT-10 did it.
- Two gaps on `main` that the replay found: inner and stored double spaces in the composed `name` (#111, behaviour 4), and an empty message file next to an absent one (#135, behaviour 1). The owner made them pilot stories 12 and 13 (2026-12-23, `workstreams/ws4-sdd.md`); both are done (#198, #206).
