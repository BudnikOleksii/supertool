# A category that a recurring transaction uses is deleted only with a replacement

Depends on: 01-create-and-read-rules-api

## What

A category can be used by recurring transactions (rules), not only by transactions. Deleting such a category must neither fail with an internal error nor leave a rule without a category. The rule moves to the replacement that the user chooses, exactly as transactions do today.

## Behaviour

1. A delete of a category that at least one rule uses, without `reassignTransactionsToCategoryId`, is answered with 422 and `UNPROCESSABLE_ENTITY`, also when the category has no transactions. Nothing is deleted.
2. With a valid replacement, all transactions and all rules of the category move to it and the category is deleted, all together or not at all.
3. A replacement of the other type, an unknown one or the category itself is rejected with 422 as today, and no rule moves.
4. Moving a rule to another category changes nothing else in it: its amount, dates and next date stay.
5. In the delete dialog, a category that only rules use leads to the same choice of a replacement as a category with transactions. The texts of the dialog say that recurring transactions move too.

## Acceptance criteria

1. Each behaviour has a test; the first three have an integration test against Postgres.
2. A category without transactions, rules and subcategories is still deleted without a replacement.
3. The changed texts exist in English and Ukrainian.
4. `pnpm gates` is green in the last commit of the branch.

## Not part of this story

- A separate replacement for rules and for transactions: one choice serves both.

## Notes

- Capability: `docs/specs/categories/spec.md`, the requirement "A category is deleted after a confirmation, and its linked items are moved first".
- Existing code: `apps/api/src/modules/transaction-categories/transaction-categories.service.ts` (`delete`), and `packages/features/src/categories-manage/ui/category-tree/use-delete-category.ts`, which already opens the choice after a 422.
