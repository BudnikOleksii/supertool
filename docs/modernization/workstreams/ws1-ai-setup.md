# WS1 — AI setup cleanup

Source: Spike AI (`_sources/ai-spike.md`, §2.2.3 diagnosis, §2.5 target setup, §3 conclusions, §4 next steps). pdfaid has the same disease at a larger scale. We apply the cure to supertool.

## Diagnosis applied to supertool

The spike found three root causes. Fix the causes, or the symptoms grow back.

1. **One source only by agreement.**
   - pdfaid: hand-copied `.cursor`.
   - supertool: `.agents/skills` is a full duplicate of `.claude/skills`. Conventions are repeated in CLAUDE.md, rules, memory and `.coderabbit.yaml`, and the copies already contradict each other (PascalCase, `en.json`).
2. **No owner and no process.**
   - Things were added per story and never removed: 23 generic agents, 2 broken commands, a `project-context` stub, `example/` references.
3. **Base context too big.**
   - 44 BMAD skills + ~60k skill lines, each with a description loaded every session.
   - Rules scoped to `**/*.ts`.
   - Generic agent prompts of 300 lines.

## Target setup

```
AGENTS.md                      ≤ 200 lines: a map — what the repo is, commands, hard rules, where to look next
CLAUDE.md                      @AGENTS.md + Claude-only notes (skills to use, hooks); tiny
apps/<x>/AGENTS.md + CLAUDE.md package-local rules (CLAUDE.md = "@AGENTS.md"), loaded only when working there
packages/<x>/AGENTS.md + CLAUDE.md   (added wave by wave by WS3; T-09)
.claude/rules/*.md             path-scoped, ONLY things a linter cannot check, no duplication with AGENTS.md
.claude/skills/                custom skills (create-pr, review-comments, later the afk-* role skills) + a minimal pinned 3rd-party set
.claude/agents/                none by default; add a subagent only when context isolation pays off (spike §2.4.4)
docs/ai/knowledge/             long-form knowledge loaded on demand (architecture, testing recipes, gotchas)
```

Principles from the spike:

- **Move text into code** where you can. A lint rule beats a prose rule.
- **Every root line must earn its place.** Ask: does every session need this?
- **Human-only commands** get `disable-model-invocation: true`. Descriptions stay short.
- **Guard against regrowth in CI** (AI-05): a size budget that can only go down, dead-link checks, and AGENTS/CLAUDE pair checks. Add a PR-template checklist item "AI setup change".
- **Ownership.** There is a single owner (you). Do a quarterly review: delete what was not used.

## Tasks and order

```
AI-01 prune ─┬─> AI-02 rules rewrite ─┐
             └─> AI-06 settings       ├─> AI-04 AGENTS.md ladder ─> AI-05 CI guardrails
AI-03 BMAD ──┴─> AI-08 3rd-party skills ┘                          └─> AI-07 memory
```

| Lane | Tasks | Conflict surface |
|---|---|---|
| A | AI-01 → AI-02 → AI-04 → AI-05 | `.claude/agents`, `.claude/commands`, `.claude/rules`, `CLAUDE.md`, `AGENTS.md` |
| B | AI-03 → AI-08 | `_bmad*`, `.claude/skills/bmad-*`, `.agents/`, `skills-lock.json` |
| C | AI-06 | `.claude/settings.json`, `.mcp.json` |
| D | AI-07 (after AI-04) | `~/.claude/projects/…/memory/` (outside the repo) |

AI-01 and AI-03 can start at once, and AI-06 can run next to both.

## Interaction with other workstreams

- **WS3:** every architecture wave adds or updates the nested `AGENTS.md` of its package (T-09). AI-04 only creates the ladder for packages that exist today.
- **WS4:** the `review-comments` and `create-pr` skills stay until the afk-* role skills replace them (SDD-05/06). `story-cycle` outlived AI-03 and was deleted with SDD-05.
- **CLAUDE.md "pattern authority"** points at `_bmad-output/planning-artifacts/architecture.md`. AI-03 moves that file to `docs/history/bmad/` and repoints the reference. ARCH-01 later replaces it with `docs/architecture/target-architecture.md`.

## Definition of done (workstream)

- What a session loads at start is ≤ 7.5k tokens. Measure it with `/context` on a fresh clone and record the number in AI-05.
- No duplicate skill trees. No broken references: the CI check is green.
- No BMAD in `.claude/skills`. No `_bmad/`.
- Each remaining agent, skill and command has a reason to exist, written in its description.
