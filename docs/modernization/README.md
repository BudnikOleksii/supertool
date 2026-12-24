# supertool modernization

This is the working folder for the 2026-12 revamp of supertool. It holds plans, decisions and task cards, and both people and agents work from it. Each task card can be done by one agent in one session, on its own branch, in its own worktree.

## Goals

| # | Workstream | Goal | Plan |
|---|---|---|---|
| WS1 | AI setup cleanup | Small, owned and correct agent setup: a short root context, no duplicates, no broken references, no BMAD | [ws1-ai-setup.md](workstreams/ws1-ai-setup.md) |
| WS2 | Dependencies | Every dependency on its newest stable version, shared versions in a pnpm catalog, Radix UI → Base UI, automated updates from now on | [ws2-deps.md](workstreams/ws2-deps.md) |
| WS3 | Architecture | Move the frontend to the pdfaid target architecture (FSD layers as packages + Ports & Adapters), enforced by oxlint plugins and negative fixtures | [ws3-architecture.md](workstreams/ws3-architecture.md) |
| WS4 | Custom SDD | Build and pilot our own SDD framework (working name `afk`), which replaces BMAD. Autonomous role agents coordinate through GitHub issues, PRs and labels | [ws4-sdd.md](workstreams/ws4-sdd.md) |

Also read [decisions.md](decisions.md) (taken and **open** decisions) and [context/current-state.md](context/current-state.md) (audit of the repo as of 2026-12-20).

## Sequencing

```mermaid
flowchart LR
  subgraph P1[Phase 1 · clean slate — all parallel]
    AI01[AI-01 prune agents/commands]
    AI03[AI-03 retire BMAD]
    DEP01[DEP-01 toolchain + catalog]
    ARCH01[ARCH-01 target design]
    SDD01[SDD-01 finalize design]
    QA01[ARCH-03 e2e safety net]
  end
  subgraph P2[Phase 2 · foundations]
    AI02[AI-02 rules rewrite]
    AI04[AI-04 AGENTS.md ladder]
    DEPx[DEP-02..09 upgrades + Base UI]
    ARCH02[ARCH-02 lint contour]
    SDD02[SDD-02..04 core + runner]
  end
  subgraph P3[Phase 3 · migrate + pilot]
    ARCHm[ARCH-04..07 shared, adapters, entities]
    SDD05[SDD-05 team-lead pilot]
  end
  subgraph P4[Phase 4 · scale out]
    ARCHf[ARCH-08 feature slices ×N]
    SDDr[SDD-06..09 other roles]
  end
  P1 --> P2 --> P3 --> P4
  DEP01 --> DEPx --> ARCH02
  ARCH01 --> ARCH02 --> ARCHm --> ARCHf
  DEP01 --> QA01 --> DEPx
  QA01 --> ARCHf
  SDD02 --> SDD05 --> ARCHf
```

Key cross-workstream edges:

- **DEP before ARCH file moves.** Major upgrades (DEP-03 to DEP-07) should land before ARCH-04 starts moving files. Doing both at once produces painful conflicts.
- **DEP-09 (Radix → Base UI) before ARCH-04.** Rewrite the components first and move `packages/ui` → `shared/ui` afterwards. Never do both in one change.
- **DEP-02 (oxlint ≥ 1.9x) before ARCH-02.** The architecture rules are oxlint JS plugins.
- **ARCH-03 (e2e safety net) early.** The repo has no e2e tests today. They are needed to prove there is no regression both in the frontend upgrade (DEP-04) and in every feature migration (ARCH-08).
- **SDD-05 (team-lead role) is piloted on small real stories (T-63).** The ARCH-08 slices are not stories: workers of the orchestrator session run them in seven PRs (T-118).
- **AI-04 sets up the AGENTS.md ladder.** Every later ARCH wave adds or updates the nested `AGENTS.md` of the package it touches, as part of its acceptance criteria.

## Task board

This table is an index. The status of an open card is its GitHub issue (T-21): the issue holds the status and the discussion, and the card stays the specification. A card without an issue is closed. New work starts as an issue, not as a card; the one exception is a dependency major that needs code changes, which gets a DEP card (T-59).

| ID | Title | Depends on | Size | Status |
|---|---|---|---|---|
| **WS1 — AI setup** |||||
| [AI-01](tasks/AI-01-prune-agents-commands.md) | Prune generic agents, dead commands, duplicate `.agents/` | — | S | done |
| [AI-02](tasks/AI-02-rules-rewrite.md) | Rewrite rules: fix contradictions, scope paths, drop linter-restating text | AI-01 | M | done |
| [AI-03](tasks/AI-03-retire-bmad.md) | Retire BMAD: remove skills/config, archive outputs, drop PNGs | — | M | done |
| [AI-04](tasks/AI-04-agents-md-ladder.md) | AGENTS.md as root map + nested AGENTS/CLAUDE pairs; context budget ≤ 7.5k tokens | AI-02, AI-03 | M | done |
| [AI-05](tasks/AI-05-guardrails-ci.md) | AI-setup guardrails in CI: size budget, dead links, AGENTS/CLAUDE pairs | AI-04 | S | done |
| [AI-06](tasks/AI-06-settings-permissions.md) | Settings, permissions, hooks, MCP: tighten and clean | AI-01 | S | done |
| [AI-07](tasks/AI-07-memory-cleanup.md) | Prune the auto-memory; move repo facts into docs | AI-04 | S | done |
| [AI-08](tasks/AI-08-third-party-skills.md) | Review third-party skills; keep a minimal pinned set | AI-03 | S | done |
| **WS2 — Dependencies** |||||
| [DEP-01](tasks/DEP-01-toolchain-catalog.md) | Node 26 LTS, pnpm, turbo; pnpm catalog for shared deps | — | M | done |
| [DEP-02](tasks/DEP-02-lint-format-tooling.md) | oxlint, oxfmt (repo reformat), stylelint 18 | DEP-01 | M | done |
| [DEP-03](tasks/DEP-03-typescript-7.md) | TypeScript 7 (spike for Nest decorator metadata first) | DEP-01 | M | done |
| [DEP-04](tasks/DEP-04-frontend-stack.md) | Next, React, next-intl, zod, RHF + resolvers 7, sass 2 (Radix left as is → DEP-09) | DEP-01, ARCH-03 | L | done |
| [DEP-05](tasks/DEP-05-storybook-vite.md) | Storybook 11 + Vite 8 | DEP-04 | S | done |
| [DEP-06](tasks/DEP-06-backend-stack.md) | NestJS 12, nestjs-pino 5, helmet 9, better-auth 1.7, drizzle, unplugin-swc 2 | DEP-01 | L | done |
| [DEP-07](tasks/DEP-07-test-stack.md) | Vitest 5, jsdom 31, testing-library, testcontainers; fix dead `test:e2e` | DEP-01 | M | done |
| [DEP-08](tasks/DEP-08-automated-updates.md) | Dependabot with exact pins, grouping and a 3-day cooldown | DEP-01 | S | done |
| [DEP-09](tasks/DEP-09-radix-to-base-ui.md) | Migrate `packages/ui` from Radix UI to Base UI (3 parallel sub-tasks) | DEP-04, ARCH-03 | L | done |
| [DEP-10](tasks/DEP-10-ci-optimization.md) | CI optimization: path-aware jobs behind one aggregate required check (docs-only PRs skip build/test) | ARCH-03 | M | done |
| [DEP-11](tasks/DEP-11-pre-push-e2e-docker-hygiene.md) | e2e on pre-push (path-aware, one run at a time); Docker containers, volumes and images cleaned up after every use | ARCH-03 | M | done |
| [DEP-12](tasks/DEP-12-explicit-api-property.md) | Explicit `@ApiProperty` on API DTOs instead of the swagger CLI plugin (removes a TS 7 blocker) | DEP-03 | M | done |
| [DEP-13](tasks/DEP-13-faster-contour-tests.md) | Run the negative tests of the fixture harness on one check (the CI job `test` took more than 7 minutes) | ARCH-02, DEP-10 | S | done |
| [DEP-14](tasks/DEP-14-shorter-ci.md) | Shorten CI further: no repeated or unneeded work in `test` and `e2e` | DEP-10, DEP-13 | M | done |
| [DEP-15](tasks/DEP-15-node-test-environment.md) | Finish the fixture harness of DEP-14, and measure the `node` test environment (gain below 15 s: not switched) | DEP-14 | S | done |
| **WS3 — Architecture** |||||
| [ARCH-01](tasks/ARCH-01-target-design.md) | Target architecture for supertool: mapping, package map, decisions | — | M | done |
| [ARCH-02](tasks/ARCH-02-lint-contour.md) | Wave 0: enforcement contour (oxlint JS plugins, fixtures, suppressions, CI) | ARCH-01, DEP-02 | L | done |
| [ARCH-03](tasks/ARCH-03-e2e-safety-net.md) | Playwright e2e + visual baselines for key flows (also guards DEP-04) | DEP-01 | M | done |
| [ARCH-04](tasks/ARCH-04-shared-foundation.md) | Wave 1: `shared/{ui,core,config,lib}` packages (`core`/`config` shared with the API) | ARCH-02, DEP-09 | M | done |
| [ARCH-05](tasks/ARCH-05-ports-adapters.md) | Ports & adapters: env + app-shell skeleton, error-reporter, backend-api (+ `api-contract` split), auth, port-fakes | ARCH-04 | L | done |
| [ARCH-06](tasks/ARCH-06-entities.md) | Entities: period, category, transaction, session | ARCH-04, ARCH-05 | M | done |
| [ARCH-07](tasks/ARCH-07-feature-slice-skill.md) | Feature-slice skill + two reference slices (`transactions-export`, `transaction-delete`) with baseline specs | ARCH-05, ARCH-06 | M | done |
| [ARCH-08](tasks/ARCH-08-feature-slices.md) | Migrate the 12 remaining feature slices (seven PRs, up to three in parallel), each with its baseline spec | ARCH-07, ARCH-03 | XL | done |
| [ARCH-09](tasks/ARCH-09-widgets-surfaces-shell.md) | Widgets (`app-frame`), 7 surfaces, app-shell; thin `apps/money-tracker` | ARCH-08 | L | [#235](https://github.com/BudnikOleksii/supertool/issues/235) |
| [ARCH-10](tasks/ARCH-10-close-contour.md) | Close the contour: delete legacy packages, suppressions, legacy rules | ARCH-09 | M | [#236](https://github.com/BudnikOleksii/supertool/issues/236) |
| [ARCH-11](tasks/ARCH-11-api-boundaries.md) | API (NestJS) layer boundaries as lint rules | ARCH-02 | S | done |
| **WS4 — Custom SDD** |||||
| [SDD-01](tasks/SDD-01-finalize-design.md) | Close open questions; write the framework spec | — | M | done |
| [SDD-02](tasks/SDD-02-plugin-core-scripts.md) | afk skeleton (project skills, no plugin) + deterministic state scripts (queue, claim, labels, gates) | SDD-01 | L | done |
| [SDD-03](tasks/SDD-03-runner.md) | `afk-loop` runner: `claude -p` per tick, AFK-NEXT, backoff, kill switch, budget | SDD-02 | M | done |
| [SDD-04](tasks/SDD-04-github-bootstrap.md) | GitHub bootstrap: labels, branch protection, merge policy, identity | SDD-01 | S | done |
| [SDD-05](tasks/SDD-05-team-lead-role.md) | Team-lead role (story-cycle → issue-driven), piloted on small real stories | SDD-03, SDD-04 | L | done |
| [SDD-06](tasks/SDD-06-code-reviewer-role.md) | Own background code reviewer (verdict per head SHA, possibly Codex); replaces CodeRabbit | SDD-02 | M | done |
| [AI-09](tasks/AI-09-remove-coderabbit.md) | Remove CodeRabbit (config, mentions, process) | SDD-06 | S | [#237](https://github.com/BudnikOleksii/supertool/issues/237) |
| [AI-10](tasks/AI-10-ai-usage-analytics.md) | Local analytics of AI usage: cost, time, model, skill, phase (hooks + report); cost per phase of the Opus 5.6 map (T-89) | SDD-05 | M | [#238](https://github.com/BudnikOleksii/supertool/issues/238) |
| [SDD-07](tasks/SDD-07-pm-prd-roles.md) | PM + PRD reviewer roles (async grilling, PRD PR, story materialization) | SDD-05 | L | [#246](https://github.com/BudnikOleksii/supertool/issues/246) |
| [SDD-08](tasks/SDD-08-research-concept-roles.md) | Researcher + concept reviewer roles (idea index, backpressure) | SDD-07 | M | [#247](https://github.com/BudnikOleksii/supertool/issues/247) |
| [SDD-09](tasks/SDD-09-bug-roles.md) | Bug hunter + bug fixer roles | SDD-05, ARCH-03 | M | [#248](https://github.com/BudnikOleksii/supertool/issues/248) |
| [SDD-10](tasks/SDD-10-inbox-retro.md) | Human inbox, notifications, papercuts, retro agent | SDD-05 | M | [#249](https://github.com/BudnikOleksii/supertool/issues/249) |
| [SDD-11](tasks/SDD-11-story-items-auto-merge.md) | Story items with a computed verdict; no `proposal.md`; merge conflicts seen by the runner; then `autoMerge: true` | SDD-06 | M | done |
| [SDD-12](tasks/SDD-12-fewer-team-lead-stops.md) | Fewer stops of the team lead: a denied side step does not stop a finished phase; tighter budgets; one gate script | SDD-11 | M | done |
| **Carried-over debt (open items of the BMAD ledger, saved by AI-03; triaged on 2026-12-21, T-66; the verdict of every item is in its card)** |||||
| [DEBT-01](tasks/DEBT-01-auth-fetch-resilience.md) | Auth and fetch-edge resilience (frontend) (every item moved to its ARCH card or closed; #14 waits for its trigger) | — | M | done |
| [DEBT-02](tasks/DEBT-02-import-seed-engine.md) | Import and seed engine correctness (engine frozen until ARCH-10; UI items moved to ARCH-08) | ARCH-10 | L | [#239](https://github.com/BudnikOleksii/supertool/issues/239) |
| [DEBT-03](tasks/DEBT-03-concurrency-multi-instance.md) | Concurrency, multi-instance readiness, security posture (API) | — | M | [#240](https://github.com/BudnikOleksii/supertool/issues/240) |
| [DEBT-04](tasks/DEBT-04-api-robustness-tests.md) | API robustness and test hardening | — | M | [#241](https://github.com/BudnikOleksii/supertool/issues/241) |
| [DEBT-05](tasks/DEBT-05-frontend-ux-edges.md) | Transactions, dashboard, navigation and landing UX edges (every item of the triage moved to its ARCH card; #29 to #38 wait for their trigger) | ARCH-03 | L | done |
| [DEBT-06](tasks/DEBT-06-design-system-a11y.md) | Design-system primitives and accessibility | DEP-09 | M | [#242](https://github.com/BudnikOleksii/supertool/issues/242) |
| [DEBT-07](tasks/DEBT-07-tooling-gates-config.md) | Tooling, gates and runtime config | — | S | [#243](https://github.com/BudnikOleksii/supertool/issues/243) |
| [DEBT-08](tasks/DEBT-08-deferred-product-scope.md) | Deferred product scope and process agreements | SDD-05 | S | [#244](https://github.com/BudnikOleksii/supertool/issues/244) |
| [DEBT-09](tasks/DEBT-09-storybook-a11y-gate.md) | Storybook a11y gate with `@storybook/addon-vitest` | DEP-09 | S | done |
| [DEBT-10](tasks/DEBT-10-lint-afk-and-guard-scripts.md) | Lint `scripts/afk` and the bash guard (after the first pilot story) | — | M | [#245](https://github.com/BudnikOleksii/supertool/issues/245) |
| **Bugs (found by the e2e suite; become `bug` issues after SDD-05)** |||||
| [BUG-01](tasks/BUG-01-e2e-found-defects.md) | Stale list after a partial bulk delete and after rename → delete; duplicate-email sign-up shows a generic error | ARCH-03 | M | done |

## Protocol for agents

1. **Pick a task.** Its issue must be open, and every card in `depends_on` must be `done` or have a closed issue. A story with the label `ready` belongs to the afk team lead: leave it alone. The `touches:` paths of the card must not overlap with an in-progress task. A task counts as in progress if a `TOOLS-<ID>/*` branch or an open PR for it exists: check with `git ls-remote --heads origin 'TOOLS-<ID>/*'` and `gh pr list --search <ID>`.
2. **Claim it.** Create the branch `TOOLS-<ID>/<kebab-slug>` in a separate worktree and push it right away. The pushed branch is the claim.
3. **Read only what the card lists.** That is the card itself, its workstream doc, [decisions.md](decisions.md), and the sources named under "Context". Do not read the whole `_sources/` folder.
4. **Stop on open decisions.** If the task needs one that is still open in `decisions.md`, stop and ask the human. Never decide it yourself.
5. **Do the work.** Follow the hard rules of the root `AGENTS.md`: exact versions, no eslint/prettier, tests in the same change, en+uk parity, conventional commits.
6. **Prove it.** Run every command under "Verification" with `--force` for turbo (the turbo cache can replay stale results). For UI-touching tasks, do visual QA with playwright-cli in both themes. The dev server must be on `:3000` because auth is pinned there, so only one UI-QA task can run at a time.
   - **Push with `pnpm push`; e2e runs there, not as a separate step.** `pnpm push` (`scripts/ops/push.mjs`, T-83) takes no arguments: on a clean tree it runs the pre-push checks on `HEAD`, records the verified SHA, branch and time in a one-shot stamp under the git directory, and only then pushes the current branch to `origin` and confirms the remote ref (one retry). The pre-push hook (`.husky/pre-push`) skips its checks only for that branch at that SHA within 30 minutes, then deletes the stamp; a plain `git push` of anything else runs them in full. The checks run the Playwright suite when the pushed commits can affect the app and skip it for docs-only and claim pushes. Do not run `pnpm test:e2e` as an extra verification step; a card that needs e2e evidence quotes the output of `pnpm push` (or of the hook) in its PR. The e2e run serialises across worktrees with the machine lock `devserver`: if another run holds it, `pnpm push` waits before it connects to GitHub. Wait with it.
   - **The same checks run the architecture contour first** (`pnpm lint:arch:fixtures`, then `pnpm lint:arch`) for any pushed code change, and stop before e2e starts when it fails. See `packages/lint-config/AGENTS.md`.
   - **Never push with `--no-verify`, and never write the stamp by hand** (writing it is the same as `--no-verify`; the bash guard denies any command that names it). That switch is for the human. If the checks stop the push (Docker not running, a port held by another process, a failing spec), fix the cause or report it.
   - **Clean up Docker after yourself.** An agent that starts a compose project or builds or pulls images uses its own project name (`docker compose -p <card-id> …`), and before it reports it removes what it created: `docker compose -p <card-id> down --volumes`, then `pnpm docker:clean --project <card-id>`. Never remove a container, volume or image you did not create; plain `pnpm docker:clean` (everything stale that this repo created, on the whole machine) is for the human or the `afk` runner. `pnpm docker:clean --dry-run` only lists.
7. **Finish it.** The PR body says `Closes #<issue>`. In the same PR, set `status: done` in the card and in this table, and write what was done under "Outcome" in the card. A follow-up becomes an issue, or a row in the DEBT card it belongs to. Open the PR with the `create-pr` skill.
8. **No side quests.** If you find something outside the card's scope, write it down; don't fix it.

### Card format

```yaml
---
id: DEP-01
title: …
workstream: WS2
status: issue           # issue | done
issue: 123              # holds the status while the card is open
depends_on: []
touches: [package.json, pnpm-workspace.yaml]   # conflict surface for parallel work
size: S | M | L | XL
human_gate: false       # true = needs human approval of a plan/decision before code
---
```

Sections: Goal · Context · Scope / Out of scope · Steps · Acceptance criteria · Verification · Follow-ups · Outcome (when it is done).

## Cards and issues

The cards that were open on 2026-12-24 have one issue each, with the label `story` and without `ready`, so the team lead does not take them. To hand one to the team lead, split it into stories of size S or M and give each its own issue with the lists `## Behaviour` and `## Acceptance criteria` (`docs/sdd/spec.md` §3.4). DEBT-10 is not for the team lead. The closed cards are the archive.
