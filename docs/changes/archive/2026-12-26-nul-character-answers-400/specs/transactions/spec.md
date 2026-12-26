## ADDED Requirements

### Requirement: A transaction request with the character U+0000 is rejected

The system SHALL reject a request to the transaction endpoints with status 400, the code `VALIDATION_ERROR` and a validation message that names the field, when a string field of the JSON body, an element of a list in it, a query parameter of the endpoint or the `:id` holds the character U+0000. Such a request SHALL store, change and delete nothing. Other control characters and line breaks SHALL NOT be a reason to reject a note. The content of an imported file is not covered.

#### Scenario: A note or a category id with U+0000

- GIVEN a signed-in user with an expense category and a stored transaction
- WHEN the user creates or changes a transaction with U+0000 in `note` or in `categoryId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND no transaction is created and the stored one is unchanged

#### Scenario: A bulk delete with U+0000 in one id

- GIVEN a signed-in user with a stored transaction
- WHEN the user sends `POST /api/v1/transactions/bulk-delete` with the id of that transaction and an id that holds U+0000
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `idList`
- AND the stored transaction is not deleted

#### Scenario: A query parameter with U+0000

- GIVEN a signed-in user
- WHEN the client lists transactions with `%00` in `search` or `categoryId`, or exports them with `%00` in `categoryId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the parameter

#### Scenario: A transaction id with U+0000

- GIVEN a signed-in user with a stored transaction
- WHEN the client sends `GET`, `PATCH` or `DELETE /api/v1/transactions/a%00b`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `id`
- AND the stored transaction is unchanged

#### Scenario: A note with other control characters

- GIVEN a signed-in user with an expense category
- WHEN the user creates a transaction whose note holds a tab, line breaks, U+0001 and U+007F
- THEN the response is 201 and the note is stored unchanged

#### Scenario: An unknown transaction id without U+0000

- GIVEN a signed-in user
- WHEN the client reads, changes or deletes a transaction with an unknown id that does not hold U+0000
- THEN the response is 404 with the error code `NOT_FOUND`

#### Scenario: A search without U+0000

- GIVEN a signed-in user with a transaction whose note is "Lunch"
- WHEN the client lists transactions with `search=Lunch`
- THEN the response is 200 and holds that transaction

### Requirement: The API contract documents the validation answer of a single transaction

The OpenAPI document of the API SHALL list the status 400 with the error body of the API, `ErrorResponseDto`, for reading and for deleting a transaction by its id.

#### Scenario: The validation answer of a single transaction is in the contract

- GIVEN the OpenAPI document built from the API
- WHEN the responses of `GET` and `DELETE /api/v1/transactions/{id}` are read
- THEN each lists 400, and its JSON body refers to `ErrorResponseDto`
