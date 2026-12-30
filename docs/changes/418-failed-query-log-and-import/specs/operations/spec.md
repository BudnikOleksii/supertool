# Operations

## ADDED Requirements

### Requirement: The output holds no value of a failed query

When a database query fails, no line that the API or its seed command writes about this error SHALL hold a value that was sent with the query: no amount, no note, no name, no email and no session token. This SHALL hold for the error, for its causes, and for the lines of the authentication, of the background job and of a start that fails. It SHALL also hold for a value that the database repeats in its message or in the details of its error. The method and the URL of the request SHALL stay as the client sent them. The answer to the client SHALL NOT change.

#### Scenario: A query of a request fails

- GIVEN a running API and a database that refuses a transaction with an error whose message and details repeat its note
- WHEN a signed-in user creates a transaction with a distinctive amount and note
- THEN the response is 500 with the error envelope of the API and the code `INTERNAL_ERROR`
- AND the whole output of the API holds neither the amount nor the note

#### Scenario: The session of a request cannot be read

- GIVEN a running API whose table of sessions cannot be read, and a signed-in user
- WHEN the user sends a request with the session cookie
- THEN the response is 500
- AND the whole output of the API does not hold the session token, with or without its signature

#### Scenario: A sign-in fails in the database

- GIVEN a running API whose table of users cannot be read
- WHEN a client signs in with a distinctive email
- THEN the response is 500 with an empty body
- AND the whole output of the API, its error output included, does not hold the email

#### Scenario: A sign-up fails in the database

- GIVEN a running API whose database refuses a new user
- WHEN a client signs up with a distinctive name and email
- THEN the response is 422 with the code `FAILED_TO_CREATE_USER`
- AND the whole output of the API holds neither the name nor the email

#### Scenario: The background job cannot create a transaction

- GIVEN a recurring transaction with a due date, and a database that refuses its transaction
- WHEN the work runs
- THEN the line of the error holds the id of the recurring transaction and the database code
- AND it holds neither the amount nor the note

#### Scenario: A start fails in the database

- GIVEN a database that refuses the transactions of the seed
- WHEN the API process or the seed command is started
- THEN it exits with a non-zero code, and its error output holds the message and the code of the database
- AND the whole output holds no amount of the seed, no name of its categories and no email of the operator

### Requirement: The line of a failed query lets a developer find the place

The log line of a failed query SHALL hold the type of the error, the Postgres `code`, the message of the database, the stack, and the text of the query with its placeholders. Where a value of the query was, the line SHALL show `[Redacted]`. The line of a query that failed in a request SHALL name the method and the path of the request, also when the request is one of the authentication.

#### Scenario: The line of a failed request

- GIVEN a running API and a database that refuses a transaction
- WHEN a signed-in user creates a transaction
- THEN the line `Unhandled exception` holds the type, the Postgres `code`, the message of the database, the stack with the places in the code and the text of the query
- AND it holds the method and the URL of the request

#### Scenario: The line of the authentication

- GIVEN a running API whose table of users cannot be read
- WHEN a client signs in
- THEN the log holds an error with the Postgres `code`, the message of the database, the stack and the text of the query
- AND this line holds the method `POST` and the path `/api/v1/auth/sign-in/email`

#### Scenario: The database repeats a value in its message

- GIVEN a database error of the class "data exception" with the message `invalid input syntax for type numeric: "distinctive"`
- WHEN it is logged
- THEN the line holds `invalid input syntax for type numeric: [Redacted]` and not the value

#### Scenario: Another error keeps its line

- GIVEN an error that is no failed query
- WHEN it is logged
- THEN the line holds its type, its message, its stack and its other fields as before
