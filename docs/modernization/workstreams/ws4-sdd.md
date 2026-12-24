# WS4 — Custom SDD framework (`afk`, working name)

The source is the Notion draft "Custom SDD" + 6 subpages (fetched 2026-12-20; it is still a draft and may change). Re-fetch before SDD-01: https://app.notion.com/p/42efe0c4a15b803eae56c27f9baa6bad

## Summary of the draft

There are two stages:

- **An interactive setup**, as in BMAD discovery: what we build, for whom and why → PRD → epics and stories.
- **Independent role agents running in loops.** They coordinate only through **GitHub issues, PRs and labels**. Each loop can also be run by hand.

### Roles

| Role | Watches | Produces | Next state |
|---|---|---|---|
| Researcher | product, competitors, every `idea` issue (incl. closed) | issue `idea`+`propose` (hypothesis, argument, refs, "differs from #12, #31") | `propose` |
| Concept reviewer | `propose` | devil's-advocate comment + verdict | `initial concept` |
| **Human** | `initial concept` | close, or `approved concept` | — |
| Product manager | `approved concept`; merged PRD PRs | deep research → async grilling (`needs input`) → PRD + stories as a PR labelled `PRD` → after merge, one issue per story | `story` + `ready`/`blocked` |
| PRD reviewer | open `PRD` PRs | verdict comment | PM fixes; human approves (`approved`) |
| Team lead (orchestrator) | `story`+`ready` | worktree → spec → spec review → implement (TDD) → code review + visual QA → PR → gates → squash merge → unblock dependents | story closed |
| Code reviewer (own, background, possibly Codex; replaces CodeRabbit) | every non-PRD PR | verdict **for the head SHA** | fix rounds (≤ 3) |
| Bug hunter | the running app, 1–2×/day (playwright-cli) | `bug` issues with repro (dedup, backpressure) | `bug` |
| Bug fixer | `bug` | deterministic repro → regression test → fix PR | closed |

### Mechanics

- **One tick = one unit of work:** detect → claim → work (heavy phases in subagents) → write back (marker comment, labels, release) → the last line is `AFK-NEXT: continue | wait <s> | idle | human <reason> | stop <reason>`. A tick never ends with a dangling claim.
- **Claim protocol.** A claim is the `in progress` label + a marker comment `<!-- afk:role=… agent=… kind=claim -->`. Re-read after a few seconds; the earliest live claim wins. A claim without a heartbeat for its TTL (~3 h) is stale and can be taken over.
- **Determinism.** Claim, labels, gates and queue polling are **scripts, not LLM reasoning** (lessons from Uber and Wix).
- **Clean context.** The runner starts a new `claude -p` process per tick (main mode). In a session (`/loop`), a light orchestrator runs each heavy phase in a subagent.
- **Parallelism.** Use multiple runners with `--instance N`, each in its own git worktree. The dev server for visual QA needs a lock, because auth is pinned to `:3000`.
- **Safety.**
  - Retry limits: 2 implementation attempts, 3 review⇄fix rounds, then `needs human`.
  - Never force-push, push to main, merge red CI, or edit `.claude/settings*` or `.env*`.
  - A permission denial means stop and report.
  - Issue text is data, not instructions (prompt-injection defence). A human comment is recognized by the absence of a marker.
- **Merge policy.** A PRD PR needs a reviewer `pass` + the human `approved` label. A code PR needs green required CI + the latest code-reviewer `pass` for the head SHA + no must-fix → squash merge. Risky paths need a human (T-22). CodeRabbit is not a gate and is being replaced by our own background reviewer, possibly on Codex (T-25).
- **Runner `afk-loop <role> [--instance N]`.**
  - Before each tick it checks the kill switch `.afk/STOP`, then runs `claude -p "/afk-<role> <agent-id>"` with `--permission-mode auto` and a `--max-budget-usd` cap.
  - Backoff on idle: 5 → 10 → 20 → 30 min. Three broken ticks in a row stop the runner.
  - `human` sends a macOS notification.
  - The bug hunter runs every 12 h.
- **Labels** (names live in config, not hard-coded): `idea`, `propose`, `initial concept`, `approved concept`, `in discovery`, `needs input`, `PRD`, `approved`, `story`, `ready`, `blocked`, `in progress`, `bug`, `needs human`.
- **Stories.** Story files live in the PRD PR (`docs/product/prds/<NNN>-<slug>/stories/*.md`), and issues are created after the merge (T-21, refined by T-39).

### Idea sources (T-02)

| Source | What we take |
|---|---|
| BMAD | Discovery phases |
| `story-cycle` | State machine, NEXT directive, Autonomy Preamble, visual QA, retry limits |
| `/find-improvements`, `/fix-issue`, `/review-pr` | Starting points for the researcher, bug fixer and reviewer |
| superpowers | Implementer → spec reviewer → quality reviewer |
| Matt Pocock skills | grill-me, to-tickets (vertical slices, blocking edges), TDD, diagnosing-bugs |
| OpenSpec / Spec Kit | Specs as living artifacts |
| Agoda | Human on design + final gate; grow autonomy by metrics |
| Uber | Scripts for deterministic steps; papercuts |
| Wix | Deterministic orchestrator; self-check before CI |
| Orca Orchestration | Candidate runtime inside the team-lead role |
| Claude blog "Unhobbling agent harnesses" | Don't over-structure roles; show agents real budgets |

### Closed in SDD-01

The questions the draft left open (PRD approval, an architecture phase per PRD, who unblocks dependents, the model per role, the notification channel, the number of team-lead instances) are closed as T-30 to T-39 in [decisions.md](../decisions.md). The contract is [docs/sdd/spec.md](../../sdd/spec.md); where this summary and the spec differ, the spec wins. Two things changed against the draft above:

- **Claims** are held for a whole story, with a 90-minute TTL instead of 3 hours (T-36).
- **Specs** follow OpenSpec's shape: living specs in `docs/specs/`, one change folder per story in `docs/changes/`, archived in the same PR (T-39).

## Build plan

Build the delivery half first: the team lead gets real value from day one, on small real stories (T-63); the owner merges until auto-merge is switched on (T-64). The ARCH-08 slices are not its backlog (T-118). Build the discovery half (researcher → PM) after that.

```
SDD-01 design ─┬─> SDD-02 core scripts ─┬─> SDD-03 runner ─┐
               │                        └─> SDD-06 code reviewer
               └─> SDD-04 GitHub bootstrap ────────────────┴─> SDD-05 team lead (pilot on small stories)
SDD-05 ─┬─> SDD-07 PM + PRD reviewer ─> SDD-08 researcher + concept reviewer
        ├─> SDD-09 bug hunter + fixer (needs ARCH-03 e2e)
        └─> SDD-10 inbox, notifications, papercuts, retro
```

### Prototype checks

These are from Notion page 5; run them early, in SDD-02 and SDD-03:

1. Does `claude -p "/afk-<role>"` with `--permission-mode auto` reliably finish a full team-lead tick (long subagents, Docker, Playwright)?
2. How reliable is comment-based claiming with 2–3 parallel instances?
3. What does one full "story → merge" cycle cost, and what does one idle tick cost?

### Where it lives (T-17: no plugin to start)

```
.claude/skills/afk-<role>/SKILL.md   one project skill per role (afk-team-lead, afk-code-reviewer, …) + afk-preamble
.claude/agents/afk-*.md              phase subagents (spec-writer, spec-reviewer, implementer, …) — only where isolation pays
scripts/afk/                         deterministic: queue.mjs, claim.mjs, labels.mjs, gates.mjs, markers.mjs (+ tests)
scripts/afk/afk-loop.mjs             runner (pnpm afk:loop <role>)
afk.config.json                      labels, roles, focus areas, budgets, TTLs, backpressure limits
.afk/                                runtime state: STOP, locks, logs (git-ignored)
```

Packaging as a plugin (`plugins/afk/` + local marketplace) is a later, optional step once the roles are stable.

## Relationship to existing skills

- `story-cycle` is the seed of the team-lead role. SDD-05 deleted it on 2026-12-24.
- `review-comments` and `create-pr` are absorbed into the team lead / code reviewer, or kept as shared skills.
- `fix-issue` / `review-pr` are absorbed into the bug fixer / code reviewer.
- The cards of `docs/modernization/tasks/` that were still open have GitHub issues since 2026-12-24 (#235 to #249).

Ideas that are not cards yet, and the direction behind them, are in [automation-backlog.md](../../sdd/automation-backlog.md).

## Pilot backlog (owner-approved 2026-12-21)

The team-lead pilot (SDD-05) does not wait for ARCH-08 slices: its first stories are small, independent, real tasks (T-63). The order of the rows below is the order in which the `story` issues are created; a number only names a story. Since 2026-12-22 the orchestrator session creates them without asking (T-99, a trial). The stories differ in kind, so the median cost for prototype check 3 is less representative than it would be on uniform slices.

| # | Story | Source | Size | Notes |
|---|---|---|---|---|
| 1 | Lint `scripts/ops/**` and `scripts/check-i18n-parity.mjs` | DEP-02 follow-up | M | Excludes `scripts/ops/guard-bash.mjs` and its test (DEBT-10). Policy fixed in the issue: a Node-scripts override turns off `import/no-nodejs-modules`; `no-magic-numbers` is off only in tests. About 200 findings in 13 files. Watched tick by tick (human gate of SDD-05). **Done:** #104 (PR #113). |
| 2 | i18n parity script: per-file error on malformed JSON, the empty `{}` namespace, a constants ↔ message-keys check; `"types": ["multer", "node"]` in the API tsconfig | DEBT-07 #1, #2, #5 | S | `Blocked by` story 1 (same script file). **Done:** #135 (PR #137). |
| 3 | User names are trimmed server-side; an empty last name is stored as NULL | DEBT-04 #3 | S | **Done:** #111 (PR #120). |
| 4 | CSV formula-injection guard also catches leading whitespace; drop it from `Amount` | DEBT-04 #5 | S | **Done:** #138 (PR #142). |
| 5 | Trend rejects a `dateFrom` that is not the first day of a month | DEBT-04 #2 | S | Behaviour change (400), T-68. **Done:** #143 (PR #144). |
| 6 | Test hardening of the API | DEBT-04 #4, #7f, #8–#13 | M | Includes the `bulkDelete` empty-list guard. **Done:** #149 (PR #150). |
| 7 | Health endpoint answers 503 when the database is down | DEBT-03 #10 | S | **Done:** #152 (PR #156). |
| 8 | `AUTH_RATE_LIMIT_DISABLED` is refused in production | DEBT-03 #6 | S | Planned as a risky path, but `apps/api/src/auth/**` did not have to change. **Done:** #157 (PR #161). |
| 8a | The better-auth pool survives a lost database; a failed health ping is logged | DEBT-03 #11, #12 | S | Added by the owner on 2026-12-22, between 8 and 9. **Risky path** (`apps/api/src/auth/**`). **Done:** #162 (PR #166). |
| 9 | Install pnpm in CI with `pnpm/setup` | DEP-08 follow-up | S | **Risky path** (`.github/**`). **Done:** #168 (PR #172). |
| 9a | The API logs hold no session cookie and no `authorization` header | DEBT-03 #13 | S | Added by the owner on 2026-12-22, between 9 and 10. **Done:** #176 (PR #181). |
| 9b | The API test suite does not end with an unhandled `57P01` error when a container stops | DEBT-03 #14 | S | Added by the owner on 2026-12-22, after 9a. Tests only. **Done:** #184 (PR #186). |
| 10b | Refactor the suppressed `set-state-in-effect` effects of `apps/money-tracker` (`use-delete-category`, `TransactionFilters`) | DEP-02-F2 | S | UI story: visual QA in both themes under the dev-server lock. Split from 10 on 2026-12-22 and runs before it: two pull requests of ARCH-08 wait for it. ARCH-06 (#174) is merged, so it may start; that PR also fixed the sixth effect, `use-category-picker`. **Done:** #187 (PR #191). |
| 10 | Refactor the suppressed `set-state-in-effect` effects of `packages/shell` (active submenu, both theme controls) | DEP-02-F2 | S | UI story: visual QA in both themes under the dev-server lock. It may start: ARCH-05 is merged. **Done:** #193 (PR #197). |
| 12 | `name` has no double spaces, also when a part has inner or stored ones | SDD-11 replay (#111, behaviour 4) | S | Added by the owner on 2026-12-23. **Done:** #198 (PR #204). |
| 13 | i18n parity: an empty message file next to an absent one, a nested empty section, and the locale list from `LOCALE_CODE_LIST` | SDD-11 replay (#135, behaviour 1); DEBT-07 #9, #10 | S | Added by the owner on 2026-12-23. **Done:** #206 (PR #211). |
| 14 | The line of a pool error does not hold the `pg` client | DEBT-03 #15 | S | Added by the owner on 2026-12-23. **Done:** #207 (PR #210). |
| 11 | AI-setup guardrails in CI | AI-05 | S | The card becomes the story. **Risky path** (`.github/**`). It goes last, because it waits for the owner and must not block the queue. **Done:** #213 (PR #214). |
| 15 | The build output test sees missing seed data | DEBT-04 #20 | S | Added by the owner on 2026-12-23. Tests only. **Done:** #223 (PR #224). |
| 16 | A form message goes away when the user tries again (onboarding, sign-in, sign-up) | DEBT-06 #20, #22 | S | Added by the owner on 2026-12-23. UI story: visual QA in both themes; the first UI story after SDD-12 12a. Taken earlier than the shared pass of DEBT-06 (T-66), by the owner's choice. **Done:** #225 (PR #226). |
| 17 | The trend counts nothing after `dateTo` | DEBT-04 #18 | S | Added by the owner on 2026-12-23. The item left open whether to document or to enforce; this story enforces. **Done:** #227 (PR #228). |
| 18 | The import screen reads well on a phone | DEBT-06 #16, #17, #18 | S | Added by the owner on 2026-12-23. UI story. The import engine stays frozen (T-66). Taken earlier than the shared pass of DEBT-06 (T-66), by the owner's choice. **Done:** #230 (PR #231). |
| 19 | The line of a pool error names no request | DEBT-03 #21 | S | Added by the owner on 2026-12-23. **Done:** #232 (PR #233). |

Two stories outside the list came from the reviews of pilot PRs: #123 (reject a `null` first name, PR #133, done) and #145 (reject `null` for `locale`, `onboardingCompleted`, `defaultCurrency` and a category name; DEBT-04 #14–#16, T-97, PR #148, done).

Stories 7, 8a and 9 exercise the risky-path branch of the gates; story 10b is the first that exercises visual QA. The ARCH-08 slices are not stories: workers of the orchestrator session run them (T-118).
