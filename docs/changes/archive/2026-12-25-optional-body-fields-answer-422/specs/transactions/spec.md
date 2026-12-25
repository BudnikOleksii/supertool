# Transactions: delta for #296

## ADDED Requirements

### Requirement: A null note is rejected

The system SHALL reject a `POST /api/v1/transactions` or `PATCH /api/v1/transactions/:id` request whose `note` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL write nothing.

#### Scenario: A new transaction with a null note

- GIVEN a signed-in user with an expense category and no transactions
- WHEN the user sends `POST /api/v1/transactions` with valid values and `note: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `note`
- AND no transaction is created

#### Scenario: A changed transaction with a null note

- GIVEN a transaction with the note "Lunch"
- WHEN the user sends `PATCH /api/v1/transactions/:id` with another amount and `note: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `note`
- AND the amount and the note of the transaction are unchanged

### Requirement: A transaction request without a note stores an empty note

The system SHALL store an empty note when a request that creates or changes a transaction does not contain `note`.

#### Scenario: A new transaction without a note

- GIVEN a signed-in user with an expense category
- WHEN the user sends `POST /api/v1/transactions` with valid values and without `note`
- THEN the response is 201 with `note: ""`

#### Scenario: A changed transaction without a note

- GIVEN a transaction with the note "Lunch"
- WHEN the user sends `PATCH /api/v1/transactions/:id` with valid values and without `note`
- THEN the response is 200 with `note: ""`
