# Categories

## MODIFIED Requirements

### Requirement: A category is deleted after a confirmation, and its linked items are moved first

The system SHALL ask for a confirmation before it deletes a category. When the category has subcategories, transactions or recurring transactions, the system SHALL delete it only together with a target for them, and SHALL move them there. One target, `reassignTransactionsToCategoryId`, serves the transactions and the recurring transactions; the subcategories have a target of their own. The moves and the delete SHALL happen all together or not at all. A move SHALL change nothing in a recurring transaction except its category and the time of its last update. A target SHALL have the type of the category. Subcategories go under another main category or to the top level; when a subcategory has subcategories of its own, only the top level is possible. The dialog SHALL stay open while the delete runs. When the delete fails, the dialog SHALL stay open with a message and SHALL keep the chosen targets. When the user confirms again and a new request is sent, the old message SHALL go away before that request ends. When the new request fails as well, its message SHALL be shown.

#### Scenario: A category without linked items is deleted

- GIVEN a category "Animals" without subcategories, transactions and recurring transactions
- WHEN the user confirms its delete
- THEN it is gone from the list

#### Scenario: The subcategories are moved

- GIVEN a main category "Food" with the subcategory "Groceries", and a main category "Pets"
- WHEN the user deletes "Food" and chooses "Pets" for its subcategories
- THEN "Food" is gone and "Groceries" is a subcategory of "Pets"

#### Scenario: No target is chosen for the subcategories

- GIVEN the delete dialog of a category with subcategories
- WHEN the user confirms without a target for them
- THEN the dialog shows "Choose where to move the subcategories." and nothing is deleted

#### Scenario: The category has transactions

- GIVEN a category with transactions and without subcategories
- WHEN the user confirms its delete and the server answers that it has linked items
- THEN the dialog asks where to move the transactions and recurring transactions and deletes nothing until a target is chosen

#### Scenario: Only recurring transactions use the category

- GIVEN a category with a recurring transaction and without transactions and subcategories
- WHEN the user confirms its delete and the server answers that it has linked items
- THEN the dialog asks where to move the transactions and recurring transactions, as for a category with transactions
- AND it deletes nothing until a target is chosen

#### Scenario: No target is sent for recurring transactions

- GIVEN a category with a recurring transaction and without transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without `reassignTransactionsToCategoryId`
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

#### Scenario: The transactions and the recurring transactions are moved together

- GIVEN a category with transactions and recurring transactions, and another category of the same type
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with the other category as `reassignTransactionsToCategoryId`
- THEN the response is 204, the category is gone, and all its transactions and recurring transactions are in the other category

#### Scenario: A moved recurring transaction keeps its values

- GIVEN a category with a recurring transaction
- WHEN the category is deleted with a target
- THEN the recurring transaction has the target as its category
- AND its type, amount, currency, note, start date, interval, step, end date and next date are unchanged

#### Scenario: The target of recurring transactions is not valid

- GIVEN a category with a recurring transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId` set to a category of the other type, an unknown category, a category of another user or the category itself
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

#### Scenario: The delete fails after the target of the transactions was accepted

- GIVEN a category with a transaction, a recurring transaction and a subcategory
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with a valid `reassignTransactionsToCategoryId` and without a target for the subcategory
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND the transaction, the recurring transaction and the subcategory stay in the category

#### Scenario: The server rejects the chosen targets

- GIVEN the delete dialog with a chosen target
- WHEN the user confirms and the server answers with the code `UNPROCESSABLE_ENTITY`
- THEN the dialog shows "The items cannot be moved this way. Fill in every field, or reload the page and choose again."
- AND it keeps the chosen targets, and nothing is moved or deleted

#### Scenario: A target would make a third level

- GIVEN a main category whose subcategories should move under a subcategory, or whose subcategory has a subcategory and should move under another category
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with that target
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted

#### Scenario: The delete is still running

- GIVEN a confirmed delete without an answer yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open until the answer comes

#### Scenario: The user confirms again after an error

- GIVEN the delete dialog of a category without linked items, with the message of a failed request
- WHEN the user confirms again and the new request still runs
- THEN the dialog stays open and shows no message

#### Scenario: The user confirms again after the targets were rejected

- GIVEN the delete dialog with chosen targets and the message of a failed request
- WHEN the user confirms again and the new request still runs
- THEN the dialog stays open with the chosen targets and shows no message

#### Scenario: The next request fails as well

- GIVEN the delete dialog with the message of a failed request
- WHEN the user confirms again and the new request fails
- THEN the dialog stays open and shows only the message of the new failure
- AND it keeps the targets when some were chosen

### Requirement: A null target for the transactions of a deleted category is rejected

The system SHALL reject a `DELETE /api/v1/transaction-categories/:id` request whose `reassignTransactionsToCategoryId` is `null` with status 400 and the code `VALIDATION_ERROR`, whether or not the category has transactions or recurring transactions, and SHALL move and delete nothing. Without the field, the system SHALL delete a category that has no linked items, and SHALL reject the delete of a category with transactions or recurring transactions with status 422 and the code `UNPROCESSABLE_ENTITY`.

#### Scenario: A null target for a category without linked items

- GIVEN a category "Pets" without subcategories, transactions and recurring transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `reassignTransactionsToCategoryId`
- AND "Pets" is still in the list

#### Scenario: A null target for a category with transactions

- GIVEN a category "Groceries" with a transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `reassignTransactionsToCategoryId`
- AND "Groceries" and its transaction are unchanged

#### Scenario: No target for a category without linked items

- GIVEN a category "Pets" without subcategories, transactions and recurring transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without a target
- THEN the response is 204 and "Pets" is gone from the list

#### Scenario: No target for a category with transactions

- GIVEN a category "Groceries" with a transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without a target
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted
