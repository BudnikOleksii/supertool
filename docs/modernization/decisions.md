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
| T-40 | **Server ports reach slices as parameters.** A slice's `api` segment exports readers `(api, params)` and action factories `(ports) => (input)`; the `'use server'` bindings live only in `app-shell/src/server-actions/`; the route file gets ports from `getServerPorts()` and passes ports and bound actions down as props. Fallback, only by a new decision: a server-ports package importable from `api`, if prop threading proves too heavy in the ARCH-07 reference slices. Rejected: a global registration slot. | User 2026-12-20 (ARCH-01 interview) |
| T-41 | **One `BackendApi` port with one member per OpenAPI tag** (`transactions`, `categories`, `analytics`, `users`), typed with `api-contract` types; methods resolve with data or throw `AppError`. No per-slice gateway layer. Rejected: a generic `BackendChannel`; one port per slice. | User 2026-12-20 (ARCH-01 interview) |
| T-42 | **One set of layer packages for all tools, flat slice namespace.** Reopen when the first slice of a second tool is planned. `entities/session` and `features/auth` carry no Money Tracker knowledge. | User 2026-12-20 (ARCH-01 interview) |
| T-43 | **Slice list:** 4 entities (`transaction`, `category`, `period`, `session`), 14 features, 1 widget (`app-frame`), 7 surfaces, as listed in `docs/architecture/target-architecture.md` §4. This includes `transaction-form` + `transaction-delete`, `CategoryPicker` as entity UI, one `analytics` slice, one `auth` slice with change-password. | User 2026-12-20 (ARCH-01 interview) |
| T-44 | **`@supertool/core` and `@supertool/config` are dual packages** (built to `dist`, one import shape `@supertool/<pkg>/src/<path>` through an `exports` map; short spike in ARCH-04). `apps/api` may import these two `@supertool/*` packages and no other (lint rule). | User 2026-12-20 (ARCH-01 interview) |
| T-45 | **The locale-aware navigation wrapper lives in `@supertool/lib/src/i18n-navigation/`**, the only directory of `lib` allowed to import Next.js and next-intl. | User 2026-12-20 (ARCH-01 interview) |
| T-46 | **`ErrorReporter` port now, minimal:** `report(error, context?)` with a console adapter; `console.*` is banned outside it. No external telemetry. | User 2026-12-20 (ARCH-01 interview) |
| T-47 | **Segment direction inside a slice is `ui → api → model → lib`.** `model` is the innermost core (no React, Next.js or ports); `api` is the server edge. This replaces the `ui → model → api → lib` order of the first ws3 draft. | User 2026-12-20 (ARCH-01 interview) |
| T-48 | **`process.env` is allowed in `adapter-env` and in root-level `*.config.ts` files only.** `next.config.ts` keeps a local parse. A `createToolNextConfig()` factory in `app-shell` is a later idea, not planned work. | User 2026-12-20 (ARCH-01 interview) |
| T-49 | **Messages stay in the tool app; one namespace per owner** (feature, widget, surface, entity with UI) plus `common`. A slice migration moves its keys into its own namespace in both locales. | User 2026-12-20 (ARCH-01 interview) |
| T-50 | **UI libraries get allow-lists, not wrappers:** `@base-ui/*` and `sonner` only in `@supertool/ui`; `recharts` only in `features/*/ui`; `next-themes` only in `app-shell` and `widgets/*/ui`; `react-hook-form` only in `ui` segments; `lucide-react` in any `ui` segment. A `recharts` wrapper in `@supertool/ui` is a later idea. | User 2026-12-20 (ARCH-01 interview) |
| T-51 | **Reference slices for ARCH-07:** `transactions-export` first, `transaction-delete` immediately after as the second example. | User 2026-12-20 (ARCH-01 interview) |
| T-52 | **Port fakes live in the test-only tooling package `@supertool/port-fakes`** (depends on `core`; a `devDependency` of layer packages). | User 2026-12-20 (ARCH-01 interview) |
| T-53 | **A context read by exactly one slice is declared in a private directory of that slice's `ui` segment**, through `createStrictContext`, and is never exported. `model` stays free of React. | User 2026-12-20 (ARCH-01 interview) |
| T-54 | **`AppError` carries `code` (`ErrorCode` or `UNKNOWN`), `message`, `statusCode?`, `details?`, `cause?`.** No `recovery` field. | User 2026-12-20 (ARCH-01 interview) |
| T-55 | **Storybook may import** `@supertool/ui`, the `ui` segment of `entities` / `features` / `widgets`, `@supertool/lib` and `@supertool/port-fakes`. | User 2026-12-20 (ARCH-01 interview) |
| T-56 | **Capabilities and baseline specs.** Behaviour specs live in `docs/specs/<capability>/spec.md` for the capabilities `auth`, `onboarding`, `dashboard`, `transactions`, `import-export`, `categories`, `settings` (`landing` has none while it is static). The slice → capability map is §15 of the architecture doc. Each ARCH-07 / ARCH-08 slice PR writes the baseline spec for the behaviour it migrates. Format and workflow: `docs/sdd/spec.md`. | User 2026-12-20 (ARCH-01 interview) |

## Open

| ID | Question | Options | Recommendation | Blocks |
|---|---|---|---|---|
| O-15 | Which capability specifies the behaviour of the `app-frame` widget (navigation, mobile drawer, theme switch, locale switch, user menu)? | Join `settings` / an eighth capability / no spec | **Not recommended by the agent; raised by ARCH-01 as OPEN-Q17** | ARCH-09 `09a` (its baseline spec) |
| O-09 | TypeScript 7 for the NestJS API? | TS 7 everywhere / TS 7 in frontend only, keep 6.x for `apps/api` if decorator metadata is not supported | **Decide after the DEP-03 spike** | DEP-03 |
