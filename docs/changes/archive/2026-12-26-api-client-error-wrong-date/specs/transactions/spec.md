## ADDED Requirements

### Requirement: The API names the transaction field that holds no calendar date

The system SHALL reject a request to create, change, list or export transactions whose date is not a calendar date with status 400, the code `VALIDATION_ERROR` and a validation message that names the field and says that it must be a calendar date.

#### Scenario: A new transaction with a date that does not exist

- GIVEN a signed-in user
- WHEN the client sends `POST /api/v1/transactions` with `date` `0000-01-01` and otherwise well-formed fields
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its only validation message is `date must be a calendar date`

#### Scenario: A list from a date that does not exist

- GIVEN a signed-in user
- WHEN the client sends `GET /api/v1/transactions?dateFrom=2025-02-30&dateTo=2025-03-10`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its only validation message is `dateFrom must be a calendar date`
