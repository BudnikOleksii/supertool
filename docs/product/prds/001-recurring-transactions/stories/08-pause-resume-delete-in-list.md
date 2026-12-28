# A user pauses, resumes and deletes a recurring transaction from the list

Depends on: 07-recurring-form

## What

Every row of the page "Recurring" gets the actions that fit the status of the recurring transaction (rule): pause, resume and delete. The user sees the result in the list at once.

## Behaviour

1. A row of an active rule offers "Pause", a row of a paused one "Resume". A finished rule offers neither. Every row offers "Delete" and still offers "Edit".
2. After "Pause" the row shows the status paused and no next date. After "Resume" it shows active and the new next date. When a status filter hides the changed rule, it leaves the list.
3. While a pause or a resume runs, its button is disabled. When it fails, a message says so, or a link to sign-in is shown when the session has ended, and the row stays as it was.
4. "Delete" asks for a confirmation that names the amount and the interval of the rule and says that the transactions already created stay. Cancel deletes nothing.
5. After a confirmed delete the rule is gone from the list. The status filter stays, and so does the page while it still has rows; otherwise the last page is shown.
6. The dialog does not close while the delete runs. When the delete fails, it stays open with a message, or with a link to sign-in. The message goes away when the user confirms again and when the dialog is opened again.
7. When the rule no longer exists, a message says so for each of the three actions.

## Acceptance criteria

1. Each behaviour has a test, and an e2e spec pauses, resumes and deletes a rule.
2. The e2e spec shows that a transaction created by the rule is still in the list of transactions after the delete.
3. All texts exist in English and Ukrainian.
4. The actions are reachable with the keyboard, need no hover, and fit a phone; the visual QA of the pull request shows it.
5. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- Deleting several rules: `09-bulk-delete-in-list`.
- Pausing or resuming several rules at once: not planned.

## Notes

- Capability: `docs/specs/recurring-transactions/spec.md`.
- The example of the dialog and its messages is `packages/features/src/transaction-delete/`.
