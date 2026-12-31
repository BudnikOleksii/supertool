# Categories

## ADDED Requirements

### Requirement: An item that gets into a category while its delete runs is treated as a linked item

When another request adds a transaction, a recurring transaction or a subcategory to a category while a `DELETE /api/v1/transaction-categories/:id` for it runs, the system SHALL answer as for a category that had the item before the delete. Without a target for the new item, the system SHALL answer with status 422 and the code `UNPROCESSABLE_ENTITY`, and SHALL move and delete nothing. With a valid target, the system SHALL delete the category and SHALL move the new item to the target together with the other linked items.

#### Scenario: A transaction or a recurring transaction is added during a delete without a target

- GIVEN a category "Food" without linked items, and another request that has written a transaction or a recurring transaction with "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" without a target, and the other request finishes after that
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Food" and the new item in it are unchanged

#### Scenario: A transaction is added during a delete that names a target only for the subcategories

- GIVEN a main category "Food" with the subcategory "Groceries", a main category "Pets", and another request that has written a transaction with "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with only `reassignChildrenToParentId` set to "Pets", and the other request finishes after that
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Groceries" is still a subcategory of "Food", and nothing is moved or deleted

#### Scenario: A transaction or a recurring transaction is added during a delete with a target

- GIVEN a category "Food" with a transaction, a category "Pets" of the same type, and another request that has written a transaction or a recurring transaction with "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with "Pets" as `reassignTransactionsToCategoryId`, and the other request finishes after that
- THEN the response is 204 and "Food" is gone
- AND the earlier transaction and the new item are in "Pets"

#### Scenario: A subcategory is added during a delete without a target

- GIVEN a main category "Food" without linked items, and another request that has written the subcategory "Lunch" of "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" without a target, and the other request finishes after that
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND "Food" is still there with the subcategory "Lunch"

#### Scenario: A subcategory is added during a delete with a target

- GIVEN a main category "Food" without linked items, a main category "Pets" of the same type, and another request that has written the subcategory "Lunch" of "Food" and has not finished
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` for "Food" with `reassignChildrenToParentId` set to "Pets" or to `null`, and the other request finishes after that
- THEN the response is 204 and "Food" is gone
- AND "Lunch" is a subcategory of "Pets", or a main category when the target was `null`
