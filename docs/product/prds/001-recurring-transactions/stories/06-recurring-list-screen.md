# The page "Recurring" lists the recurring transactions of the user

Depends on: 05-pause-resume-and-status-api

## What

The entry "Recurring" of the sidebar opens a page that shows the recurring transactions (rules) of the user with their interval, next date and status. The user can filter them by status. The page only reads; the form and the actions come with the next stories.

## Behaviour

1. The entry "Recurring" in the sidebar is a link to `/transactions/recurring` and is marked as the current page there.
2. The page shows at most 50 rules, in the order of the API: the nearest next date first. Each row shows the amount with its currency, the type, the category with its parent, the note, the interval in words ("every 2 weeks", "monthly"), the status and the next date when the rule has one. A rule with an end date shows it.
3. With more than 50 rules the user can go to the other pages. A page after the last one leads to the last page.
4. The status filter offers all, active, paused and finished. The address holds the status and the page, so that a reload and a link show the same list. A change of the filter opens the first page. An unknown status in the address counts as all.
5. A user without rules sees a text that says what recurring transactions are for. A filter without a result says that no rule has this status.
6. When the list cannot be read, the page says so and does not show an empty list. An ended session leads to sign-in.

## Acceptance criteria

1. Each behaviour has a test, and an e2e spec opens the page from the sidebar and filters it.
2. All texts exist in English and Ukrainian; the interval has the right plural forms in both ("кожні 2 тижні", "кожні 5 тижнів").
3. The page has a title of its own and exactly one heading of level one.
4. The page is usable on a phone without sideways scrolling and in both themes; the visual QA of the pull request shows it.
5. `docs/architecture/target-architecture.md` §4 and §15 name the new slice and screen.
6. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Creating and editing a rule: `07-recurring-form`.
- Pause, resume and delete: `08-pause-resume-delete-in-list` and `09-bulk-delete-in-list`.

## Notes

- Capabilities: `docs/specs/recurring-transactions/spec.md`; `docs/specs/navigation/spec.md` where it treats the entry as disabled.
- The entry is in `apps/money-tracker/src/tool.config.ts`, the route in `packages/shared/config/src/routes/routes.ts`. Both exist.
- The list of transactions (`packages/features/src/transactions-list/`) is the example, but one slice never imports another: what both need moves to `packages/entities` or `packages/shared/ui`.
