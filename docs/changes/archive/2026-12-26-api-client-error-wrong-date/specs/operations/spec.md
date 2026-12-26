## ADDED Requirements

### Requirement: The code of an error answer tells a client error from a failure of the API

In the error envelope of the API, an answer with a 4xx status that has no error code of its own SHALL carry the code `VALIDATION_ERROR`. The statuses 400, 401, 403, 404, 409, 422 and 429 SHALL keep their own codes. An answer with a 5xx status SHALL carry the code `INTERNAL_ERROR`, unless the error names a code itself.

#### Scenario: An uploaded file is too large

- GIVEN a signed-in user
- WHEN the client sends `POST /api/v1/transactions/import` with a file above the size limit of the import
- THEN the response is 413 with the error code `VALIDATION_ERROR`

#### Scenario: A JSON body is too large

- GIVEN a signed-in user
- WHEN the client sends `POST /api/v1/transactions` with a JSON body above the size limit of a request body
- THEN the response is 413 with the error code `VALIDATION_ERROR`

#### Scenario: A JSON body has an unknown charset

- GIVEN a signed-in user
- WHEN the client sends `POST /api/v1/transactions` with a JSON body whose `Content-Type` names an unknown charset
- THEN the response is 415 with the error code `VALIDATION_ERROR`

#### Scenario: A client error has a code of its own

- GIVEN an error with the status 400, 401, 403, 404, 409, 422 or 429 that names no code
- WHEN the API answers with it
- THEN the code is, in this order, `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `UNPROCESSABLE_ENTITY` or `TOO_MANY_REQUESTS`

#### Scenario: The API fails

- GIVEN an error with the status 500 or 503 that names no code
- WHEN the API answers with it
- THEN the code is `INTERNAL_ERROR`

#### Scenario: A failure names its code

- GIVEN an error with the status 503 that names one of the error codes of the API
- WHEN the API answers with it
- THEN the code is the one that the error names
