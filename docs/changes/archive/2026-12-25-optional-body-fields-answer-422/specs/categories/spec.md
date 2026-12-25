# Categories: delta for #296

## ADDED Requirements

### Requirement: A null parent of a new category is rejected

The system SHALL reject a `POST /api/v1/transaction-categories` request whose `parentId` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL create nothing. A request without `parentId` SHALL create a main category.

#### Scenario: A new category with a null parent

- GIVEN a signed-in user
- WHEN the user sends `POST /api/v1/transaction-categories` for "Travel" with `parentId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `parentId`
- AND no category "Travel" is created

#### Scenario: A new category without a parent

- GIVEN a signed-in user
- WHEN the user sends `POST /api/v1/transaction-categories` for "Travel" without `parentId`
- THEN the response is 201 with `parentId: null`

### Requirement: A null target for the transactions of a deleted category is rejected

The system SHALL reject a `DELETE /api/v1/transaction-categories/:id` request whose `reassignTransactionsToCategoryId` is `null` with status 400 and the code `VALIDATION_ERROR`, whether or not the category has transactions, and SHALL move and delete nothing. Without the field, the system SHALL delete a category that has no linked items, and SHALL reject the delete of a category with transactions with status 422 and the code `UNPROCESSABLE_ENTITY`.

#### Scenario: A null target for a category without linked items

- GIVEN a category "Pets" without subcategories and transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `reassignTransactionsToCategoryId`
- AND "Pets" is still in the list

#### Scenario: A null target for a category with transactions

- GIVEN a category "Groceries" with a transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` with `reassignTransactionsToCategoryId: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `reassignTransactionsToCategoryId`
- AND "Groceries" and its transaction are unchanged

#### Scenario: No target for a category without linked items

- GIVEN a category "Pets" without subcategories and transactions
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without a target
- THEN the response is 204 and "Pets" is gone from the list

#### Scenario: No target for a category with transactions

- GIVEN a category "Groceries" with a transaction
- WHEN the user sends `DELETE /api/v1/transaction-categories/:id` without a target
- THEN the response is 422 with the error code `UNPROCESSABLE_ENTITY`
- AND nothing is moved or deleted
