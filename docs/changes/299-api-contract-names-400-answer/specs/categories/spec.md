## ADDED Requirements

### Requirement: The API contract documents the validation answer of the category endpoints

The OpenAPI document of the API SHALL list the status 400 with the error body of the API, `ErrorResponseDto`, for `POST /api/v1/transaction-categories`, `PATCH /api/v1/transaction-categories/:id` and `DELETE /api/v1/transaction-categories/:id`.

#### Scenario: The validation answer is in the contract

- GIVEN the OpenAPI document built from the API
- WHEN the responses of creating, updating and deleting a category are read
- THEN each of the three lists 400, and its JSON body refers to `ErrorResponseDto`
