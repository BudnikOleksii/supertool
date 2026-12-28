# A user deletes several recurring transactions at once

Depends on: 08-pause-resume-delete-in-list

## What

On the page "Recurring" a user selects several recurring transactions (rules) and deletes them together after one confirmation, as on the list of transactions.

## Behaviour

1. Every row has a checkbox. While at least one row is selected, a bar shows the number of selected rules and offers to select or deselect all rows of the page, to clear the selection and to delete.
2. "Delete" asks for a confirmation that names the number of rules and says that the transactions already created stay. Cancel deletes nothing and keeps the selection.
3. After a confirmed delete the rules are gone and nothing is selected. The status filter stays, and so does the page while it still has rows; otherwise the last page is shown.
4. At most 100 rules are deleted at once.
5. When some of the rules no longer exist, the dialog closes and a message says how many were deleted and how many were not. When none was deleted, the dialog stays open and says so. In both cases nothing stays selected.
6. The dialog does not close while the delete runs. When the request fails, the dialog stays open with a message, or with a link to sign-in when the session has ended, and the rows stay selected. The message goes away when the user confirms again and when the dialog is opened again.

## Acceptance criteria

1. Each behaviour has a test, and an e2e spec deletes two selected rules and keeps a third.
2. The bulk delete of transactions behaves as before; its tests pass without a change of what they check.
3. All texts exist in English and Ukrainian, with the right plural forms of the number.
4. The checkboxes and the bar work with the keyboard and fit a phone; the visual QA of the pull request shows it.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Selecting rules across several pages: not planned.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- `packages/features/src/bulk-delete/` does this for transactions, and its texts and action name transactions. One slice never imports another, so decide in the change folder whether that slice learns a second kind of item or shared parts move down.
- The limit is in `packages/shared/config/src/api-limits/transaction-bulk.ts`.
