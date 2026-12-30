# Operations

## ADDED Requirements

### Requirement: The output holds no value of a failed query

When a database query fails, no line that the API or its seed command writes about this error SHALL hold a value that was sent with the query: no amount, no note, no name, no email and no session token. This SHALL hold for the error, for its causes, and for the lines of the authentication, of the background job and of a start that fails. It SHALL also hold for a value that the database repeats in its message or in the details of its error. The value of the parameter `search` in the logged URL SHALL be replaced as the requirement "The request line describes the request" says. The answer to the client SHALL NOT change.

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

#### Scenario: A search fails in the database

- GIVEN a running API whose table of transactions cannot be read
- WHEN a signed-in user asks for the transaction list with a distinctive `search`
- THEN the response is 500 with the code `INTERNAL_ERROR`
- AND the whole output of the API does not hold the text of the search, neither as the client encoded it nor decoded

#### Scenario: An error is logged without a text

- GIVEN a failed query
- WHEN the application or the authentication logs its error and gives no text of its own
- THEN the message of the line holds no value of the query

#### Scenario: The text of a line repeats the message of a failed query

- GIVEN the message of a failed query, which lists the values of the query
- WHEN it is logged as a text and not as an error
- THEN the message of the line holds the text of the query and `[Redacted]` instead of the values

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

The log line of a failed query SHALL hold the type of the error, the Postgres `code`, the message of the database, the stack, and the text of the query with its placeholders. Where a value of the query was, the line SHALL show `[Redacted]`. When the query failed in a request, every line about its error SHALL name the method and the path of the request. This SHALL also hold for the lines of the authentication, both when the request is one of the authentication and when the authentication reads the session of another request, and for what the API writes about the error to its error output.

#### Scenario: The line of a failed request

- GIVEN a running API and a database that refuses a transaction
- WHEN a signed-in user creates a transaction
- THEN the line `Unhandled exception` holds the type, the Postgres `code`, the message of the database, the stack with the places in the code and the text of the query
- AND it holds the method and the path of the request

#### Scenario: The line of the authentication

- GIVEN a running API whose table of users cannot be read
- WHEN a client signs in
- THEN the log holds an error with the Postgres `code`, the message of the database, the stack and the text of the query
- AND this line holds the method `POST` and the path `/api/v1/auth/sign-in/email`
- AND the text `# SERVER_ERROR` in the error output is followed by the error with the same method and path

#### Scenario: The lines of a session that cannot be read

- GIVEN a running API whose table of sessions cannot be read, and a signed-in user
- WHEN the user sends a request to a protected endpoint
- THEN the log holds a line of the authentication and the line `Unhandled exception` about the error
- AND each of them holds the method and the path of this request

#### Scenario: The authentication fails without a request

- GIVEN a failed query of the authentication that no request caused, such as one of the seed
- WHEN the authentication logs its error
- THEN the line holds the error and names no request

#### Scenario: The database repeats a value in its message

- GIVEN a database error of the class "data exception" with the message `invalid input syntax for type numeric: "distinctive"`
- WHEN it is logged
- THEN the line holds `invalid input syntax for type numeric: [Redacted]` and not the value

#### Scenario: Another error keeps its line

- GIVEN an error that is no failed query
- WHEN it is logged
- THEN the line holds its type, its message, its stack and its other fields as before

## MODIFIED Requirements

### Requirement: The request line describes the request

The system SHALL log one line for each request that reaches the request logger, with the method, the URL, the status code, the duration and all request and response headers. Only these values SHALL be replaced, each with `[Redacted]`: the values of `cookie`, `authorization` and `set-cookie`, and every value of the query parameter `search`. The value of `search` SHALL be replaced in every line that holds the URL or the parameters of a request, whatever the outcome of the request, and also in the URL of the `referer` header. The path and the other parameters SHALL stay as the client sent them.

#### Scenario: The other parts of the line are kept

- GIVEN a running API
- WHEN a client sends a request with a cookie, an `authorization` header and a header of its own
- THEN the request line holds the method, the URL, the status code and the duration
- AND it holds the client's own header and the `content-type` of the response with their values

#### Scenario: A search succeeds

- GIVEN a running API and a signed-in user
- WHEN the user asks for the transaction list with a distinctive `search`, a page and a type, and gets a 200
- THEN the whole output of the API does not hold the text of the search, neither as the client encoded it nor decoded
- AND the request line holds the path, the page and the type, and `[Redacted]` as the value of `search`

#### Scenario: The search is repeated or written in another way

- GIVEN the logger configuration of the API
- WHEN a logged request has several `search` parameters, a `search[]`, or an encoded name such as `%73earch`
- THEN no line holds one of their values

#### Scenario: The page that sent the request had a search

- GIVEN the logger configuration of the API
- WHEN a logged request has a `referer` header with the URL of a page and its `search`
- THEN no line holds the value of this `search`
- AND the rest of the `referer` stays
