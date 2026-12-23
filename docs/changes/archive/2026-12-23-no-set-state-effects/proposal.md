# No effect that sets state in the delete dialog and the search field

## What and why

`use-delete-category` and `TransactionFilters` copy a prop or the URL into state in an effect, so they render twice and can paint a stale value first. Both now adjust their state while rendering or in the event handler, as `use-category-picker` does since ARCH-06. The two `react/set-state-in-effect` suppressions, and the `react/exhaustive-effect-dependencies` one next to them, are removed.

No behaviour change

The story describes the agreed behaviour. In a few short windows `main` does not keep it: a debounced URL update can revert typing, and the closing dialog loses its content. [`design.md`](design.md) §1 lists them; the new tests for them fail on `main`.

## Source

- Story: [issue #187](https://github.com/BudnikOleksii/supertool/issues/187). The behaviours, the scope and the acceptance criteria are there.
- Origin: DEP-02-F2 in [`DEP-02`](../../../modernization/tasks/DEP-02-lint-format-tooling.md), and story 10b of the pilot backlog in [`ws4-sdd.md`](../../../modernization/workstreams/ws4-sdd.md).

## Out of scope

- The effects of `packages/shell` (story 10), and the second effect of `TransactionFilters.tsx`.
- Moving files to the target layers (ARCH-08, ARCH-09), new visual design, messages.
- `useDebouncedCallback` in `packages/shared/lib`: it stays as it is.

## Story candidates

- **A delete that ends after its dialog was cancelled acts on the next dialog.** `apps/money-tracker/src/app/[locale]/categories/components/delete-category-dialog/hooks/use-delete-category.ts:174`. "Cancel" works while the delete runs. If the user then opens the dialog of another category, a late success closes it and a late error is shown in it, for the wrong category.
- **A filter change drops a search that is still on its way to the URL.** `apps/money-tracker/src/app/[locale]/transactions/components/transaction-filters/hooks/use-transaction-filters.ts:21`. `writeParams` starts from the current `searchParams`, so choosing a type before the search update has arrived writes a URL without the search. The field still shows the text, but the list is not filtered by it.
