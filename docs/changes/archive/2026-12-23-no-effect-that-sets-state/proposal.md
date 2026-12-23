# No effect that sets state in the sidebar and the theme controls

## What and why

Three effects of `packages/shell` copy the active route or "is mounted" into state, so each renders twice and can paint a stale value first. The submenu hook now follows the active route while rendering, as `use-category-picker` does since ARCH-06. Both theme controls read "is hydrated" from one `useSyncExternalStore` hook. The three `react/set-state-in-effect` suppressions are removed.

No behaviour change

The story describes the agreed behaviour. `main` breaks it in one case that the app does not reach today, and paints two stale frames; [`design.md`](design.md) §1 lists them.

## Source

- Story: [issue #193](https://github.com/BudnikOleksii/supertool/issues/193). The behaviours, the scope and the acceptance criteria are there.
- Origin: DEP-02-F2 in [`DEP-02`](../../../modernization/tasks/DEP-02-lint-format-tooling.md), and story 10 of the pilot backlog in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md).

## Out of scope

- Moving files to the target layers (ARCH-08, ARCH-09), other effects, new visual design, messages.
