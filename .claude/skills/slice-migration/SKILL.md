---
name: slice-migration
description: 'Move one existing user scenario out of apps/money-tracker into @supertool/features, with plan, commit order, own message namespace and baseline spec. Use for every slice of ARCH-08 and for any task that migrates frontend code into a slice.'
---

# Slice migration

ARGUMENTS: the slice name, as in the slice list of the card (for example `bulk-delete`).

The procedure, the plan template, the slot and message rules and the known traps are in `docs/ai/knowledge/slice-migration.md`. **Read it in full now**; this file only says in which order to use it and where to stop.

1. **Read** the slice's row and its debt items in the card, its files in `docs/architecture/inventory.md`, and `packages/features/AGENTS.md`. Check that the slices it needs are on `main`.
2. **Plan.** Fill the plan template. For the decisions (segments, actions, slots, state, namespace) use the table of step 2 of the `feature-slice` skill. No file moves before the inventory and the mapping are complete.
3. **Move, switch, reshape, delete**, in the commit order of the knowledge page. The `git mv` commit holds no reshape.
4. **Specify.** Write the baseline into `docs/specs/<capability>/spec.md` and fill the scenario table of the plan: every scenario has a test that you saw fail once.
5. **Record.** "Layout" and "Debt by slice" in `packages/features/AGENTS.md`, the lowered limits, the card.
6. **Prove.** The gates with `--force` on the committed tree, the clean clone check, visual QA, then `pnpm push` and a green job `e2e` in the pull request.
7. **PR body:** the plan (inventory, mapping, scenarios, debt), the evidence, how each new test was seen to fail, `Knowledge delta`.

Stop and report, instead of deciding yourself, when:

- the behaviour has to change and no debt item of the card asks for it;
- the slice needs another feature and a slot does not solve it;
- an action would pass through four or more components (use a slot; do not reopen T-40);
- the move needs a change in `apps/api` or in a risky path that the card does not name;
- a gate, a limit or a test would have to be weakened.
