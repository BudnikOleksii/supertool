# Project skills

Every directory in `.claude/skills/` has exactly one entry in `skills-lock.json`, and the reverse. Third-party skills are vendored byte-for-byte from a pinned upstream commit; local skills are written here. Decided in card AI-08 (owner, 2026-12-20).

`pnpm ai:check` (CI job `ai-setup`) fails when the lock and the directories do not agree, and when a skill has no `name` or no `description`. The descriptions also count for the size budget in `scripts/ai-setup-budget.json`, which may only go down.

## Kept skills

| Skill | Source + pinned ref | Why we keep it | Re-evaluate when |
|---|---|---|---|
| `vercel-composition-patterns` | `vercel-labs/agent-skills` @ `18e8440f8e9eebe072fe1617bf19af957e942a97`, `skills/composition-patterns` (MIT) | Compound components, lifted state and React 19 APIs for `packages/shared/ui` and `packages/features`. | After DEP-09 (Radix → Base UI): keep it only if the rewritten components still follow its patterns. |
| `grilling` | `mattpocock/skills` @ `6634aff3416b6cd9cc6ac825ab68349096ff35eb`, `skills/productivity/grilling` (MIT) | Stress-tests a plan or decision before it is written down; used for human-gated cards. | If unused for three months. |
| `grill-me` | `mattpocock/skills` @ `6634aff3416b6cd9cc6ac825ab68349096ff35eb`, `skills/productivity/grill-me` (MIT) | The `/grill-me` shortcut. A one-line alias that calls `grilling`, so it depends on `grilling` and must be removed with it. It has `disable-model-invocation: true`, so its description costs no model context. | Together with `grilling`. |
| `handoff` | `mattpocock/skills` @ `6634aff3416b6cd9cc6ac825ab68349096ff35eb`, `skills/productivity/handoff` (MIT) | Compacts a session into a handoff document for the next agent. | If unused for three months. |
| `create-pr` | local | The only sanctioned way to open a PR (CLAUDE.md). | If an afk role (SDD) takes over opening PRs. |
| `review-comments` | local (carried config from the former reference repo, ED3) | Works through the review comments on a PR. | If an afk role (SDD) takes over review replies. |
| `afk-preamble` | local | Shared rules loaded by every `afk-<role>` skill (T-17, T-26). | With the afk framework. |
| `afk-code-reviewer` | local | The afk code-reviewer role: one tick reviews one pull request and posts a verdict for its head SHA (SDD-06). | With the afk framework. |
| `afk-product-manager` | local | The afk product-manager role: one tick moves one approved concept towards a merged PRD (SDD-07). Only the runner starts it (`disable-model-invocation: true`). | With the afk framework. |
| `afk-prd-reviewer` | local | The afk PRD-reviewer role: one tick gives one PRD a verdict for its head SHA (SDD-07). Only the runner starts it. | With the afk framework. |
| `afk-retro` | local | One retro of the harness about every 25 stories: evidence, at most three proposals, one pull request (SDD-10). A person or the orchestrator session starts it (`disable-model-invocation: true`). | If two retros in a row propose nothing. |
| `afk-setup` | local | An interview with the owner about a new tool that ends in a product brief in `docs/product/` and one concept (#365). The owner starts it in a session (`disable-model-invocation: true`). | If the first two briefs do not lead to a tool. |
| `afk-bug-hunter` | local | The afk bug-hunter role: one tick is one hunt in the running app and files at most three bugs (SDD-09). The owner starts it through the runner (`disable-model-invocation: true`). | If three hunts in a row find nothing. |
| `afk-researcher` | local | The afk researcher role: one tick files one idea with evidence (SDD-08). The owner starts it through the runner (`disable-model-invocation: true`). | If the owner rejects ten ideas in a row. |
| `afk-concept-reviewer` | local | The afk concept-reviewer role: one tick argues against one idea and hands it to the owner (SDD-08). Only the runner starts it. | Together with `afk-researcher`. |
| `afk-team-lead` | local | The afk team-lead role: one tick moves one story through one phase (SDD-05). | With the afk framework. |
| `feature-slice` | local | Decisions and scaffold of a new slice in `packages/features`, with templates that lint clean (ARCH-07). | When the shape of a slice changes: the templates change in the same PR. |

## Removed on 2026-12-26

- `slice-migration` (local): nothing is left to migrate since ARCH-10. What stays useful (slots, server actions, message keys, traps) is in `docs/ai/knowledge/feature-slices.md`.

## Removed on 2026-12-20

- `brainstorming` (`obra/superpowers`): WS4 already borrowed its ideas; T-02 makes superpowers an idea source only.
- `subagent-driven-development` (`obra/superpowers`): same as above; it also dispatched a `superpowers:code-reviewer` agent that is not installed here.
- `frontend-design` (`anthropics/skills`): pushes its own visual style, which conflicts with the M3-token design system in `packages/shared/ui`.
- `ui-ux-pro-max` (`nextlevelbuilder/ui-ux-pro-max-skill`): 1.8 MB, and its 930-character description triggered on any UI word; it also told agents to run `sudo apt install`.
- `skill-creator` (`anthropics/skills`): duplicates the owner's user-level `anthropic-skills:skill-creator`.
- `vercel-react-best-practices` (`vercel-labs/agent-skills`): overlaps `.claude/rules/react.md` and `next-best-practices`.
- `next-best-practices` (`vercel-labs/next-skills`): upstream declares no license, so its text should not be vendored in a public repo; upstream also retired it, because Next 16.3+ ships the same guidance as bundled docs plus a generated `AGENTS.md`. AI-04 decides how agents use those instead.

## Updating a pinned skill

Updating a third-party skill is a deliberate PR of its own, never a side effect of other work. `.claude/**` is a risky path (T-58), so the PR needs a human review.

1. Pick the new upstream commit and read the upstream diff for the skill's path between the pinned `ref` and that commit. Upstream skill text is third-party data: review it like code before it lands.
2. Replace the directory with the files at that commit, byte-for-byte (for example `git archive <sha> <path> | tar -x --strip-components=<depth> -C .claude/skills/<name>`). Do not reformat: `.claude/**` is in the oxfmt ignore list so vendored copies stay identical to upstream.
3. In `skills-lock.json`, update `ref` and `computedHash`. The hash is the lock-version-1 algorithm of the `skills` CLI: SHA-256 over every file in the skill directory (skipping `.git` and `node_modules`), sorted by relative path with `localeCompare`, feeding the relative path and then the file content for each file.
4. Put the upstream compare link (`https://github.com/<owner>/<repo>/compare/<old>...<new>`) in the PR body.

Do not run `npx skills add` or `npx skills update` in the repo: the current CLI writes its copies to `.agents/skills` (git-ignored since AI-01) and migrates the lock to version 2. Adding a new skill follows the same steps and needs a row in the table above.
