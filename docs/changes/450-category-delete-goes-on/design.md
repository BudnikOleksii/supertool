# Design

## The refused delete refreshes the list

The dialog learns from the category list whether there are subcategories, and it reads that once, when it opens. The delete action calls `revalidatePath(ROUTES.categories)` only after a success.

The action also calls it when the API answers `UNPROCESSABLE_ENTITY`: the page that is open is then out of date, or may be. Next.js renders the current route again in the same response, so the new list arrives with the refusal and without a second request. Other failures do not refresh, as before.

`useDialogState` follows the list while the dialog is open: when `hasChildren` is false and the list now has a subcategory of the category, it becomes true, in the form of the `followedCategoryId` update that the hook already has (no effect). It never goes back to false before the dialog is opened again, because after a successful delete the list has no subcategories of the category any more, and the field would vanish from the closing popup. The target lists already come from the current list, so a new main category is offered too.

The alternative was a reason "has subcategories" in the answer of the API. The dialog would then ask, but offer the places of the old list, and the client would hold a second source for the same fact.

## A name that is taken is a 422 with a reason

`DELETE /transaction-categories/:id` documents 400, 401, 404 and 422. A 409 would be an answer that the contract does not name, and adding it changes `openapi.json`, which the story rules out. The answer is therefore 422 with the code `UNPROCESSABLE_ENTITY` and `details.reason` = `SUBCATEGORY_NAME_TAKEN`. `details` is a free object in the contract, and the recurring transactions already use this form (`RECURRING_TRANSACTION_REFUSAL_REASON`, `parseRefusalReason`). The reason is a constant of `@supertool/config`, not part of a DTO.

The action returns the reason as the code of its error, as `toRecurringTransactionFormState` does, and the dialog finds the message under that key.

## The constraint decides, not a check before the move

`reassignChildren` is one `UPDATE`, and the unique constraint (user, name, type, parent) refuses it with `23505`. The repository recognises this refusal and throws `CategoryNameTakenError` (`src/shared/errors/`, because a service does not import `src/database/`); the service turns it into the 422. The error leaves the database transaction, so the transactions that were already moved go back too. `runDeleteTransaction` repeats only a refused foreign key, so this error ends the delete after one run.

A query for equal names before the `UPDATE` would not see a category that another request has not committed yet, and the constraint would have to be handled anyway.

## The name of the deleted category itself

"Food" with a subcategory "Food" cannot move it to the top level: the deleted category still has the name there during the move. This is the same collision and gets the same answer. The message therefore also names the rename, which is the way on when there is no other place.
