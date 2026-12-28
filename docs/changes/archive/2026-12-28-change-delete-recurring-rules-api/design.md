# Design

"Rule" is a recurring transaction, "job" is the background work that creates its transactions, "settle" is to create the due transactions of a rule.

## 1. The dates before a change stay closed

Today the first date that can still be created is the day after `last_created_date`, or the day of `created_at` without one. A change breaks this. Take a monthly rule on the 5th that created 5 January. On 15 January it moves to the 10th: the next check of the job would create 10 January, which lies between the last created date and the change. The same happens to every date between an end date that has passed and a later change of it (behaviour 4).

So a change also sets `last_created_date` to the later of its value and **yesterday** (the day before the day of the request in `APP_TIME_ZONE`):

- every date before today is closed, and today stays open, so today's transaction is created when the changed rule has one (behaviour 2);
- when the rule has already created today's transaction, the value is today and stays, so today is closed too (behaviour 3);
- the value never goes back, also when a job of the next day was faster than the request.

The column now means: **every date of the rule up to this one is closed, because it was created or because a change skipped it.** Both readers, `findNextDate` and `findDueDateListOfRule`, need only this. The name stays. `apps/api/AGENTS.md` records the wider meaning.

Rejected: a second column for the lower bound. Every reader would take the later of the two columns, so it gives no information that anybody uses, and it costs a migration. Rejected: moving `created_at`, which is in the answers.

## 2. One database transaction

Change, in `RecurringTransactionDatesService`, with one `now` for the whole request:

1. lock the rule with `FOR UPDATE`, by its id **and** the user; no row is a 404;
2. settle it with the values of the locked row;
3. store the new values, `updated_at` = `now` and `last_created_date` as in §1; `created_at` stays;
4. settle it again with the new values. Only today can be due here;
5. read the rule for the answer, with its category.

Delete, one or several, with the same method:

1. lock the rules of the user among the ids, `ORDER BY id`, so that two bulk deletes take the locks in one order; ids without a row are the ones not found;
2. settle each of them, one after the other;
3. delete them.

An error in any step rolls everything back, also the transactions of the other rules of a bulk delete, and the request answers 500. The job then finds the same due dates again.

The job locks the same row and works only from the row it reads under the lock. So it either comes first, and the request finds nothing due, or it waits, and then finds the closed dates or no rule at all. Both cases need no new code in the job.

The cached dashboard numbers of the user are dropped after the database transaction, as `createRule` does it, when a transaction was created. Changing or deleting a rule itself changes no number.

## 3. The order of the checks of a change

1. the values (400);
2. the rule, by its id and the user (404);
3. the category (404), then its type (422 `CATEGORY_TYPE_MISMATCH`), through `TransactionCategoriesService` as for a new rule;
4. the database transaction of §2, which can still answer 404 when the rule was deleted in between.

Steps 2 and 3 run before the database transaction: the service of the categories has its own connection, and a request must not hold one while it waits for another. A refused change therefore creates no due transaction either; that stays the work of the job.

`NO_DATE_LEFT` does not exist for a change (behaviour 4).

## 4. The contract

- `PATCH` takes the full set of values, as the `PATCH` of a transaction does. `UpdateRecurringTransactionDto` has the same fields and rules as the DTO of a new rule and extends it without a new field, so the two cannot differ. An optional value that is missing gets the value it has in a new rule: no `note` is an empty note, no `endDate` is no end. This is also the only way to take an end date away, because `endDate: null` is a 400 for a new rule.
- The answer of the bulk delete is the one of the transactions: `BulkDeleteResponseDto` with `deletedCount` and `failedList` (`id`, `reason: NOT_FOUND`). A module may not import a DTO of another one, and two classes with one name collide in the OpenAPI document, so `BulkDeleteResponseDto` and `BulkDeleteFailureDto` move to `apps/api/src/shared/dtos/`. Their part of the contract does not change.
- The request is a DTO of this module, `BulkDeleteRecurringTransactionsDto`, with `idList` and the limits `MIN_BULK_DELETE_IDS` and `MAX_BULK_DELETE_IDS`. An id that is given twice is a 400, as it is for transactions.
