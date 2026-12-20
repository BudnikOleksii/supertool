# Decisions

Taken decisions are binding for every task. **Open** decisions block only the tasks listed next to them. An agent that hits an open decision stops and asks the human; it never picks an answer itself. When you close a decision, move it to "Taken" and give the date.

## Taken

| ID | Decision | Source |
|---|---|---|
| T-01 | supertool is the pilot for the custom SDD framework. BMAD is retired. The BMAD backlog is complete (epics 1–7 done). | User request 2026-12-20, Custom SDD (Notion) |
| T-02 | SDD is written from scratch (the plugin form is deferred, see T-17). BMAD, superpowers, Matt Pocock skills and `story-cycle` are idea sources only. | Custom SDD → "Прийняті рішення" |
| T-03 | SDD runtime is local only (`claude -p` runner or `/loop`). GitHub is the single source of truth: state lives in labels, agent verdicts in comments with hidden markers. | Custom SDD |
| T-04 | Code PRs auto-merge when all gates are green. PRD PRs need human approval. | Custom SDD |
| T-05 | No sprints. Kanban: work starts as soon as it is in the backlog. | Custom SDD |
| T-06 | Target frontend architecture is the pdfaid one: FSD layers as workspace packages, the Ports & Adapters wing, server-first, no barrel files (`slice/segment/file` imports), enforced by lint rules + negative fixtures + descending suppression limits. | Notion "Архітектура кодової бази", pdfaid `docs/ai/knowledge/target-architecture.md` |
| T-07 | Enforcement uses **oxlint JS plugins**, not ESLint (pdfaid did the same; CLAUDE.md hard rule 6 forbids ESLint). No Steiger, no TS project references, no dependency-cruiser for now. | pdfaid `packages/lint-config/rules`, Notion "механізми контролю" |
| T-08 | "A rule is accepted when its negative fixture fails", not when a config line exists. False-green rules are the main risk. | Notion "механізми контролю" |
| T-09 | Agent rules are written together with the migration. A rule never describes a package that does not exist yet. | Notion "механізми контролю" → "Наповнення правил" |
| T-10 | Root context budget: ≤ 7.5k tokens (about 200 lines) for what every session loads. The rest goes down a ladder: nested `AGENTS.md`, path-scoped rules, skills. | Spike AI §2.5.2 |
| T-11 | Exact pinned versions, newest stable for every dependency. | CLAUDE.md, memory `new-deps-newest-stable` |
| T-12 | Notion snapshots live in `docs/modernization/_sources/` and are git-ignored (company content). | 2026-12-20 |
| T-13 | Modernization docs and cards are in English (repo convention). Chat with the user is in Ukrainian. | 2026-12-20 |
| T-14 | Replace Radix UI with Base UI (`@base-ui/react`, newest stable) in `packages/ui`. Radix is imported only there (12 packages, 12 components). After the migration, `shared/ui` is the only place allowed to import `@base-ui/*` (vendor-isolation rule in ARCH-02). | User request 2026-12-20 |
| T-15 | **No Effector, ever** (closes O-01). Slices are server-first: RSC reads through ports, mutations through `'use server'` actions returning `ActionState`, client state in React state + URL search params + RHF. When shared client state is genuinely needed, use **zustand**, with stores living only in a slice's `model` segment. Other state libraries are not banned, but each new one needs a decision here. A lint rule bans importing `effector*` anywhere. | User 2026-12-20 |
| T-16 | Generated API client is split (closes O-02): types (`types.gen.ts`) go to `shared/core/src/api-contract/`; the runtime SDK + fetch client go to `adapters/backend-api`, which implements the backend port(s). Hard rule 2 becomes "API only through the backend port". | User 2026-12-20 |
| T-17 | SDD is a local setup for now (closes O-03). **Start without a plugin:** roles are project skills `.claude/skills/afk-<role>/`, deterministic scripts in `scripts/afk/`, config in `afk.config.json`. Package it as a plugin only after the roles are stable. | User 2026-12-20 |
| T-18 | Agents use the owner's GitHub account (closes O-04). Agent comments carry hidden `<!-- afk:… -->` markers; human approval = the `approved` label + a human comment (no marker). | User 2026-12-20 |
| T-19 | pdfaid is only an **example of the pains** we hit and the solutions we chose (closes O-11). Take ideas, configs and procedures. Never copy its code; write our own implementations sized for supertool. | User 2026-12-20 |
| T-20 | BMAD history is archived to `docs/history/bmad/`, and the 547 visual-QA PNGs (29 MB) are removed from the tree without a history rewrite (closes O-12). | User 2026-12-20 |
| T-21 | Story source of truth (closes O-05): the file in the PRD PR is the spec; the GitHub issue holds status and discussion. | User 2026-12-20 |
| T-22 | Risky paths need a human (closes O-06). A PR touching `apps/api/src/database/migrations/**`, `apps/api/src/auth/**`, the auth adapter, `api-contract/` or the OpenAPI output gets `needs human` and is never auto-merged. | User 2026-12-20 |
| T-23 | `AGENTS.md` is the primary context file; `CLAUDE.md` = `@AGENTS.md` + Claude-only notes (closes O-07). No rules generator (closes O-08). | User 2026-12-20 |
| T-24 | NestJS API: lint-enforced layering only (controller → service → repository, drizzle only in repositories, explicit `@Inject`). No FSD for the API (closes O-10). | User 2026-12-20 |
| T-25 | **CodeRabbit is not part of any gate and will be removed** (closes O-13). It is replaced by our own background reviewer (SDD-06), possibly running on Codex. Not first priority; until then CodeRabbit may keep commenting but blocks nothing. | User 2026-12-20 |
| T-26 | The framework is called `afk` (closes O-14): skills `afk-<role>`, markers `<!-- afk:… -->`, `afk.config.json`, runtime dir `.afk/`. | User 2026-12-20 |
| T-27 | Node **26 LTS** (Lithium, 26.15.1 on 2026-12-17). If Testcontainers, swc or Nest break on it, DEP-01 falls back to 24 LTS and records why. | User 2026-12-20 |
| T-28 | AI-01 deletes all 23 generic agents in `.claude/agents/`. Our own `afk-*` agents come with WS4. | User 2026-12-20 |
| T-29 | Kickoff mode until SDD-05: the plan is merged to `main` first. An orchestrator session runs worker agents in the background (Agent tool, `isolation: worktree`), only for cards with `human_gate: false`, and runs human-gated cards (ARCH-01, SDD-01, …) itself, in dialogue with the human. Workers open PRs; the orchestrator watches CI and fixes review comments; **the human merges**. Task status lives in the cards and the README board, with no GitHub issues before SDD-05. | User 2026-12-20 |

## Open

| ID | Question | Options | Recommendation | Blocks |
|---|---|---|---|---|
| O-09 | TypeScript 7 for the NestJS API? | TS 7 everywhere / TS 7 in frontend only, keep 6.x for `apps/api` if decorator metadata is not supported | **Decide after the DEP-03 spike** | DEP-03 |
