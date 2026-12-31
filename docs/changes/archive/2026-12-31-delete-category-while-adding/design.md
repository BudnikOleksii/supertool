# Design

## Run the whole delete again after the refusal

At READ COMMITTED the delete can check for linked items before another request commits one. The `DELETE` then waits for that request, and Postgres refuses it with `23503`. The database transaction is rolled back, so no move of this run is left. A second run in a new transaction sees the new item and gives the answer the category would have had from the start: 422 without a target, a move and a delete with a valid one. The rules of the delete stay in one place, and the same rerun covers an item that is moved into the category by an edit.

A lock on the category row at the start (`FOR UPDATE`) was the other option. It would take the category before the recurring transactions. The background job locks a recurring transaction first and needs the category row afterwards, to insert the transaction: the two could wait for each other, and Postgres would end one of them. The rerun holds no lock between its runs and keeps the order "recurring transactions, then transactions" of `apps/api/AGENTS.md`.

## Where it lives

- `TransactionCategoriesRepository` gets `runDeleteTransaction(callback)`: `runInTransaction`, repeated when `checkIsCategoryLinkRefused` recognises the error. A service does not import `src/database/`, so it cannot look at the error itself. `TransactionCategoriesService.delete` calls it instead of `runInTransaction` and does not change otherwise. Its callback only reads and writes through the repository it gets, so it can run twice; the analytics cache is dropped once, after the commit.
- `create` and `update` keep `runInTransaction`: there the same foreign key means a missing parent, and a rerun is not part of this story.
- `check-is-missing-category.ts` becomes `check-is-category-link-refused.ts`, because the same foreign keys now mean both "the category is gone" (import) and "the category is still used" (delete). It also covers `recurring_transactions`. The import writes no recurring transactions, so its answers do not change.

## A limit of five runs

A rerun is needed again only when one more item is committed between the check and the `DELETE` of that run. After five refused runs the error goes on as before (500, nothing changed). Without a limit, a stored row that the checks do not see, such as a subcategory that belongs to another user, would repeat the delete forever.

## What does not change

A statement of the main pool still ends after 5 seconds, also while it waits. A delete that waits longer for the other request answers 500, as today. The contract, the client and the frontend do not change: the endpoint already documents 422.
