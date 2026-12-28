# Design

## The repository of the categories moves the rules

The check and the move of the rules go into `TransactionCategoriesRepository`, next to `hasTransactions` and `reassignTransactions`: `hasRecurringTransactions` and `reassignRecurringTransactions` over the table `recurring_transactions`.

The usual way, a call to the service of the other module, does not fit here:

- The moves and the delete must share one database transaction. `runInTransaction` gives the service a repository bound to it, and no executor leaves a repository.
- `RecurringTransactionsModule` already imports `TransactionCategoriesModule`, so the call back would be a cycle.

`TransactionCategoriesRepository` already reads and moves `transactions` in this way. It imports only the schema file, so `module-isolation` holds.

## One target, resolved once

`delete` asks for the target when the category has transactions **or** rules, checks it once with `resolveTransactionTarget`, and then moves both. The field `reassignTransactionsToCategoryId` keeps its name, so the API contract and the generated client do not change.

## `updatedAt` of a moved rule

The move sets `updatedAt`, as it does for a moved transaction: the row did change. Every other value stays, and the next date stays with them, because it is calculated from the dates of the rule.
