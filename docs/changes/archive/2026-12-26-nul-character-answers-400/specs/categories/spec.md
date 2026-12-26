## ADDED Requirements

### Requirement: A category request with the character U+0000 is rejected

The system SHALL reject a request to the category endpoints with status 400, the code `VALIDATION_ERROR` and a validation message that names the field, when a string field of the body, a query parameter of the endpoint or the `:id` holds the character U+0000. Such a request SHALL store, change, move and delete nothing. Other control characters SHALL NOT be a reason to reject a name.

#### Scenario: A category name or a parent with U+0000

- GIVEN a signed-in user with a stored category
- WHEN the user creates or changes a category with U+0000 in `name` or in `parentId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND no category is created and the stored one is unchanged

#### Scenario: A target of a deleted category with U+0000

- GIVEN a category with a transaction and a subcategory
- WHEN the user deletes it with U+0000 in `reassignTransactionsToCategoryId` or in `reassignChildrenToParentId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND nothing is moved or deleted

#### Scenario: A category id with U+0000

- GIVEN a signed-in user with a stored category
- WHEN the client sends `PATCH` or `DELETE /api/v1/transaction-categories/a%00b`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `id`
- AND the stored category is unchanged

#### Scenario: A category name with another control character

- GIVEN a signed-in user
- WHEN the user creates a category whose name holds U+0001 between two letters
- THEN the response is 201 and the name is stored unchanged

#### Scenario: An unknown category id without U+0000

- GIVEN a signed-in user
- WHEN the client changes or deletes a category with an unknown id that does not hold U+0000
- THEN the response is 404 with the error code `NOT_FOUND`
