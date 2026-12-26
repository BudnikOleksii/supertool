## ADDED Requirements

### Requirement: The API names the end of the range that holds no calendar date

The system SHALL reject an analytics request whose `dateFrom` or `dateTo` is not a calendar date with status 400, the code `VALIDATION_ERROR` and a validation message that names the field and says that it must be a calendar date.

#### Scenario: A summary from a date that does not exist

- GIVEN a signed-in user
- WHEN the client sends `GET /api/v1/analytics/summary?dateFrom=2025-02-30&dateTo=2025-03-10`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its only validation message is `dateFrom must be a calendar date`
