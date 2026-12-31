# Categories: delta

## ADDED Requirements

### Requirement: The delete dialog asks for subcategories that were added after the page had loaded

When a delete is refused with the code `UNPROCESSABLE_ENTITY`, the system SHALL read the category list again, and the dialog SHALL stay open. When the category has subcategories in the new list, the dialog SHALL ask where to move them, SHALL offer the places of the new list, and SHALL keep a target that was already chosen. The user SHALL be able to finish the delete without a reload of the page.

#### Scenario: A subcategory was added on another page

- GIVEN the category list with the main category "Food" without subcategories, and the subcategory "Groceries" that was added to "Food" on another page after that
- WHEN the user confirms the delete of "Food"
- THEN the dialog stays open and asks where to move the subcategories
- AND nothing is moved or deleted

#### Scenario: The user finishes without a reload

- GIVEN the delete dialog of "Food" that asks where to move the subcategories after a refused delete
- WHEN the user chooses "Top level (no parent)" and confirms
- THEN "Food" is gone and "Groceries" is a main category

#### Scenario: The user confirms without a target for the new subcategory

- GIVEN the delete dialog of "Food" that asks where to move the subcategories after a refused delete
- WHEN the user confirms without a target for them
- THEN the dialog shows "Choose where to move the subcategories." and sends no request

#### Scenario: A target for the transactions was chosen before

- GIVEN the delete dialog with a chosen target for the transactions, and a subcategory that was added after the page had loaded
- WHEN the user confirms and the delete is refused
- THEN the dialog also asks where to move the subcategories and keeps the chosen target

### Requirement: A subcategory does not move to a place where its name is taken

When a subcategory of the deleted category would move to a place that has a category with the same name and type, the system SHALL answer with status 422, the code `UNPROCESSABLE_ENTITY` and `details.reason` set to `SUBCATEGORY_NAME_TAKEN`, and SHALL move and delete nothing. The place is another main category or the top level. The deleted category itself counts as a category of its place. The answer SHALL be the same when another request adds the category with that name while the delete runs. The dialog SHALL stay open, SHALL say that the names collide, SHALL keep the chosen targets, and SHALL let the user choose another place. The message SHALL be in the language of the user.

#### Scenario: The other main category has a subcategory with the same name

- GIVEN a main category "Food" with the subcategory "Groceries" and a transaction, and a main category "Pets" with a subcategory "Groceries"
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with "Pets" as both targets
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY` and the reason `SUBCATEGORY_NAME_TAKEN`
- AND the categories and the transaction are unchanged

#### Scenario: The top level has a category with the same name

- GIVEN a main category "Food" with the subcategory "Groceries", and a main category "Groceries" of the same type
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with `reassignChildrenToParentId: null`
- THEN the response is 422 with the reason `SUBCATEGORY_NAME_TAKEN`, and nothing is moved or deleted

#### Scenario: The subcategory has the name of the deleted category

- GIVEN a main category "Food" with a subcategory "Food"
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for the main category with `reassignChildrenToParentId: null`
- THEN the response is 422 with the reason `SUBCATEGORY_NAME_TAKEN`, and nothing is moved or deleted

#### Scenario: The name is taken while the delete runs

- GIVEN a main category "Food" with the subcategory "Lunch", a main category "Pets", and another request that has written a subcategory "Lunch" of "Pets" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with `reassignChildrenToParentId` set to "Pets", and the other request finishes after that
- THEN the response is 422 with the reason `SUBCATEGORY_NAME_TAKEN`, and nothing is moved or deleted

#### Scenario: The dialog names the collision

- GIVEN the delete dialog with a chosen place for the subcategories where a name is taken
- WHEN the user confirms
- THEN the dialog shows "A subcategory has the same name as a category in the chosen place. Choose another place, or rename one of them first."
- AND it keeps the chosen targets

#### Scenario: The user chooses another place

- GIVEN the delete dialog with the message that the names collide
- WHEN the user chooses a place where the name is free and confirms
- THEN the category is gone and its subcategories are in that place

#### Scenario: The collision is shown in Ukrainian

- GIVEN a user who reads the application in Ukrainian
- WHEN the delete is refused because a name is taken
- THEN the dialog shows "Підкатегорія має таку саму назву, як категорія в обраному місці. Оберіть інше місце або спершу перейменуйте одну з них."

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
- WHEN the user confirms and the server answers with the code `UNPROCESSABLE_ENTITY` and without a reason that the dialog knows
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
