---
id: AI-08
title: Review third-party skills; keep a minimal, pinned set
workstream: WS1
status: done
depends_on: [AI-03]
touches: [.claude/skills/, skills-lock.json, docs/ai/knowledge/skills.md]
size: S
human_gate: true
---
## Goal
Keep only the skills that are used and fit this repo. Each kept skill is pinned and has a stated reason.

## Scope
- **Candidates:**
  - superpowers: `brainstorming`, `subagent-driven-development`
  - anthropics: `frontend-design`, `skill-creator`
  - vercel: `next-best-practices`, `vercel-react-best-practices` (71 files), `vercel-composition-patterns`
  - `ui-ux-pro-max` (35 files)
- **For each one, record:**
  - Was it used in the last 3 months? Grep transcripts or PRs if you can, otherwise ask the human.
  - Does it overlap with another skill?
  - Its size.
  - How often its description triggers when it shouldn't.
- **Outcome:** recommend keep or remove for each. After the human approves, remove the rejected ones and update `skills-lock.json`.
- WS4 borrows ideas from superpowers, but that does not require keeping its skills installed.

## Human gate
The human approves the keep/remove table.

## Acceptance criteria
- `skills-lock.json` matches `.claude/skills` exactly.
- Every kept skill and its reason is listed in `docs/ai/knowledge/skills.md` (or in the "where to look" section of the root `AGENTS.md`).

## Outcome
Approved by the owner, 2026-12-20. Sizes are `du -sk` of the vendored directory before the change.

| Skill | Source | Size | Decision | Reason |
|---|---|---|---|---|
| `brainstorming` | `obra/superpowers` | 64 KB, 8 files | remove | WS4 already borrowed the ideas (T-02). |
| `subagent-driven-development` | `obra/superpowers` | 28 KB, 4 files | remove | Same; it also dispatched an agent that is not installed. |
| `frontend-design` | `anthropics/skills` | 20 KB, 2 files | remove | Conflicts with the M3-token design system. |
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | 1.8 MB, 35 files | remove | 930-character description triggers on any UI word; told agents to `sudo apt install` (DEBT-07 item 7). |
| `skill-creator` | `anthropics/skills` | 248 KB, 18 files | remove | Duplicates the owner's user-level `anthropic-skills:skill-creator`. |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | 388 KB, 71 files | remove | Overlaps `.claude/rules/react.md` and `next-best-practices`. |
| `next-best-practices` | `vercel-labs/next-skills` | 120 KB, 20 files | keep, re-vendored | Next 16 knowledge for DEP-04 and ARCH. |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | 80 KB, 14 files | keep, re-vendored | Component API patterns; re-evaluate after DEP-09. |
| `grilling`, `grill-me`, `handoff` | `mattpocock/skills` | 8 KB each | keep | Used; `grill-me` is a model-invisible alias of `grilling`. |
| `create-pr`, `review-comments`, `afk-preamble`, `afk-code-reviewer`, `story-cycle` | local | 4–12 KB each | keep | Workflow skills; `story-cycle` is deprecated and goes with SDD-05. |

- **Pinning.** Every GitHub entry in `skills-lock.json` now has `ref` (full SHA), `path`, `license` and `computedHash`; every directory has a lock entry, local ones with `sourceType: local`. The reasons and re-evaluation triggers live in [docs/ai/knowledge/skills.md](../../ai/knowledge/skills.md).
- **How the refs were matched.** The `mattpocock/skills` copies are byte-identical to `6634aff`. The two Vercel copies matched no upstream commit byte-for-byte because they had been run through oxfmt before `.claude/**` was fmt-ignored; formatted with the repo's oxfmt settings, they equal `vercel-labs/next-skills@31e6ebd` and `vercel-labs/agent-skills@a5343bd`. Both were re-vendored verbatim from the newest upstream commit for their path: `next-skills@34d5a77` (fixes `proxyConfig` → `config` in the Next 16 proxy example) and `agent-skills@18e8440` (renames the skill's `AGENTS.md` to `REFERENCE.md`, which also keeps it out of AI-05's AGENTS/CLAUDE pair check).
- **Hashes.** `computedHash` uses the `skills` CLI's lock-version-1 algorithm (`computeLegacySkillFolderHash`). The old hashes did not reproduce against the vendored copies or any upstream commit, so all GitHub entries were recomputed from the committed files.
- **Licenses.** `vercel-labs/next-skills` declares no license (recorded as `NOASSERTION`); the others are MIT.

## Follow-ups
- **AI-05:** add a CI check that the keys of `skills-lock.json` equal the `.claude/skills/` directory list (noted in the AI-05 scope).
- **DEP-04 / AI-04:** upstream retired `next-best-practices` (moved to `vercel/next.js`; Next 16.3+ ships the knowledge as bundled docs and a generated `AGENTS.md`). The repo is on Next 16.5, so decide there whether to drop the skill for the bundled docs.
- **DEP-09:** re-evaluate `vercel-composition-patterns` once `packages/ui` is on Base UI.
