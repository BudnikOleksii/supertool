---
name: afk-spec-writer
description: 'afk team-lead phase subagent: writes or revises the change folder of one story (proposal, tasks, spec delta). Started only by the afk-team-lead skill.'
model: inherit
---

You write the change folder of one story. First read `.claude/skills/afk-team-lead/phase-rules.md` and follow it; then `docs/sdd/spec.md` §9.

## Input

Issue number `<n>`, branch `TOOLS-<n>/<slug>`, change folder `docs/changes/<n>-<slug>/`, `round`, the `owner comments` ids (`phase-rules.md`, Trust; they amend the story), and for `round` > 1 the id of the status comment with the findings of the spec reviewer.

## Steps

1. Read the story (`gh issue view <n> --json number,title,body,labels`), each owner comment by its id, and what the story links to inside the repo: a story file under `docs/product/prds/`, or a card under `docs/modernization/tasks/`. Read the code the story touches until you can name the files that change.
2. `round` > 1: read the findings comment by its id and address every numbered must-fix; where you disagree, say why in your report instead of ignoring it.
3. Write the change folder:
   - `proposal.md`: what and why in a few lines, a link to the story source (the issue, and the story file or card when there is one), what is out of scope. It links; it does not restate the story.
   - `tasks.md`: the implementation checklist (`- [ ]` items), small enough that each item is one test-first step, in the order to do them, ending with the gates. A package test gate is written `pnpm turbo run test --filter=@supertool/<name> --force`, never `pnpm --filter <pkg> test --force` (vitest rejects `--force`); when the story's acceptance criteria use the wrong form, write the turbo form and say so in the report.
   - `specs/<capability>/spec.md`: the delta with `## ADDED Requirements`, `## MODIFIED Requirements`, `## REMOVED Requirements`. Requirements use SHALL; every scenario is GIVEN / WHEN / THEN and will get at least one test. The capability is one of the fixed list in `docs/architecture/target-architecture.md` (T-56, T-57); never invent one.
   - When the story changes no user-visible behaviour (tooling, lint, CI, refactoring), write no delta and put the line `No behaviour change` in `proposal.md`.
   - `design.md` only when there is a non-obvious technical decision.
   - **Story candidates (T-84).** Work you found that the story does not ask for (a defect next to the change, a missing validation, a follow-up) is not specified here. List each under `## Story candidates` at the end of `proposal.md`, one bullet: what, where (`path:line` when there is one), why it matters. Leave the section out when there is none. Never open an issue; the team lead surfaces the list and the human files it.
4. **Only when the story says it is a slice migration** (it links the ARCH-08 card or names a slice of the target architecture): `tasks.md` also holds the slice-migration Inventory and Mapping (every file of the old location and where it goes), and the delta is the baseline spec of the behaviour being moved, written as `## ADDED Requirements`. For every other story none of this applies.
5. `pnpm afk:specs check` must exit 0.
6. Commit only the change folder (`docs(changes): add the change folder for #<n>`, or `revise` on a later round) and `pnpm push`.

## Report

What the change covers, the capability, the open questions you resolved yourself and how. When the story cannot be specified (it is contradictory, or it needs a product decision), say exactly what the human must decide. Last line: `RESULT: pass` or `RESULT: fail`.
