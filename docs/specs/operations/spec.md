# Operations

## Purpose

The behaviour of the API that starting and monitoring it depends on, not a screen. This file holds the requirements added by stories so far.

## Requirements

### Requirement: The status code of the health endpoint tells whether the database is reachable

The system SHALL answer `GET /api/v1/health` with status 200 and the body `{ "status": "ok", "database": "up" }` when the database is reachable, and with status 503 and the body `{ "status": "degraded", "database": "down" }` when it is not. The 503 body SHALL NOT be the error envelope of the API and SHALL NOT hold any detail of the database error.

#### Scenario: The database is reachable

- GIVEN a running API whose database is reachable
- WHEN a client sends `GET /api/v1/health`
- THEN the response is 200 with exactly the body `{ "status": "ok", "database": "up" }`

#### Scenario: The database goes away while the API runs

- GIVEN a running API whose health endpoint has answered 200
- WHEN the database stops and a client sends `GET /api/v1/health`
- THEN the response is 503 with exactly the body `{ "status": "degraded", "database": "down" }`

#### Scenario: The database error is not exposed

- GIVEN a running API whose database check fails with an error message that names the host and the user of the database
- WHEN a client sends `GET /api/v1/health`
- THEN the response is 503 with exactly the body `{ "status": "degraded", "database": "down" }`

### Requirement: The API contract documents both health answers

The OpenAPI document of the API SHALL describe the 200 and the 503 answer of `GET /api/v1/health` with the same schema, `HealthResponseDto`.

#### Scenario: Both answers are in the contract

- GIVEN the OpenAPI document built from the API
- WHEN the responses of `GET /api/v1/health` are read
- THEN 200 and 503 are both documented and both refer to `HealthResponseDto`

### Requirement: The API refuses to run in production with the auth rate limit disabled

The system SHALL treat an environment with `NODE_ENV=production` and `AUTH_RATE_LIMIT_DISABLED=true` as invalid, and the API SHALL NOT start with it. The error SHALL name `AUTH_RATE_LIMIT_DISABLED` and say why the value is refused. Outside production the value `true` SHALL be accepted, and the value `false` or no value SHALL be accepted in every environment.

#### Scenario: The rate limit is disabled in production

- GIVEN an otherwise valid environment with `NODE_ENV=production` and `AUTH_RATE_LIMIT_DISABLED=true`
- WHEN the environment is validated
- THEN it is refused with an error that names `AUTH_RATE_LIMIT_DISABLED` and says that the rate limit protects sign-in, sign-up and change-password in production

#### Scenario: The API process does not start

- GIVEN the built API and an otherwise valid environment with `NODE_ENV=production` and `AUTH_RATE_LIMIT_DISABLED=true`
- WHEN the API process is started
- THEN it exits with a non-zero code and its error output names `AUTH_RATE_LIMIT_DISABLED`

#### Scenario: The rate limit is disabled outside production

- GIVEN an otherwise valid environment with `AUTH_RATE_LIMIT_DISABLED=true` and `NODE_ENV` set to `development` or `test`
- WHEN the environment is validated
- THEN it is accepted and the value stays `true`

#### Scenario: The rate limit is not disabled

- GIVEN an otherwise valid environment with `NODE_ENV` set to `development`, `test` or `production`, and `AUTH_RATE_LIMIT_DISABLED` set to `false` or not set
- WHEN the environment is validated
- THEN it is accepted and the value is `false`

### Requirement: The API refuses to start with a time zone that does not exist

The system SHALL read the time zone that decides which day is "today" from `APP_TIME_ZONE`. Without the variable the time zone SHALL be `Europe/Kyiv`. With a value that names no time zone, an empty one included, the API SHALL NOT start, and the error SHALL name `APP_TIME_ZONE`.

#### Scenario: No time zone is configured

- GIVEN an otherwise valid environment without `APP_TIME_ZONE`
- WHEN the environment is validated
- THEN it is accepted and the time zone is `Europe/Kyiv`

#### Scenario: Another time zone is configured

- GIVEN an otherwise valid environment with `APP_TIME_ZONE=America/New_York`
- WHEN the environment is validated
- THEN it is accepted and the time zone is `America/New_York`

#### Scenario: The time zone does not exist

- GIVEN an otherwise valid environment with `APP_TIME_ZONE` set to `Mars/Base` or to an empty text
- WHEN the environment is validated
- THEN it is refused with an error that names `APP_TIME_ZONE`

#### Scenario: The API process does not start with an unknown time zone

- GIVEN the built API and an otherwise valid environment with `APP_TIME_ZONE=Mars/Base`
- WHEN the API process is started
- THEN it exits with a non-zero code and its error output names `APP_TIME_ZONE`

### Requirement: The API process survives the loss of its database

The API process SHALL keep running when PostgreSQL ends its connections, idle or in use. It SHALL log one error for each idle connection that is lost this way, naming the connection pool it belonged to. The loss of a connection in use SHALL fail only the work that used it. When the database is reachable again, the same process SHALL serve requests that need it, sign-in included, without a restart.

#### Scenario: Postgres ends the idle connections of both pools

- GIVEN a running API with an idle connection in the main pool and one in the pool of better-auth
- WHEN PostgreSQL ends these connections
- THEN the process keeps running and `GET /api/v1/health` answers 200
- AND the log holds one error for each ended connection, with the name of its pool

#### Scenario: Postgres ends a connection in the middle of a database transaction

- GIVEN a running API that is creating the transactions of a recurring transaction
- WHEN PostgreSQL ends the connection of this work
- THEN the process keeps running and `GET /api/v1/health` answers 200
- AND the log holds an error with the id of the recurring transaction

#### Scenario: The database comes back

- GIVEN a running API that has lost its idle connections and answers `GET /api/v1/health` with 503 because the database refuses connections
- WHEN the database accepts connections again
- THEN the same process answers `GET /api/v1/health` with 200 and a sign-in with valid credentials succeeds

### Requirement: Database failures are logged with their cause and without credentials

The system SHALL log an error with the cause each time the database check of `GET /api/v1/health` fails; the HTTP answer SHALL stay the one defined for an unreachable database. No log line SHALL hold the connection string of the database or a password.

#### Scenario: A failed database check is logged

- GIVEN a running API whose database refuses connections
- WHEN a client sends `GET /api/v1/health`
- THEN the log holds an error that names the cause of the failure
- AND the response is 503 with exactly the body `{ "status": "degraded", "database": "down" }`

#### Scenario: The output holds no credentials

- GIVEN an API process that has served a sign-in, has lost its idle connections and has failed a database check
- WHEN everything the process has written to its output is read
- THEN it holds neither the connection string nor the password of the database, nor the password used to sign in

### Requirement: The logs hold no session cookie and no authorization header

No log line of the API SHALL hold the value of a request `cookie` header, of a request `authorization` header or of a response `set-cookie` header, whatever the outcome of the request and the level of the line. Where a line lists the headers and one of these was present, the line SHALL show the text `[Redacted]` as its value.

#### Scenario: A signed-in request succeeds

- GIVEN a running API and a user who has signed in
- WHEN the user sends a request with the session cookie and an `authorization` header and gets a 200
- THEN the output of the API holds neither the value of the session cookie nor the value of the `authorization` header
- AND the request line shows `[Redacted]` for both headers

#### Scenario: A request fails

- GIVEN a running API
- WHEN a client sends a cookie and an `authorization` header with requests that end with 401, 404 and 500
- THEN the output of the API holds neither value, in the request lines and in the line of the unhandled exception

#### Scenario: A response sets cookies

- GIVEN the logger configuration of the API for `development`, `test` or `production`
- WHEN a logged response sets one cookie or several cookies
- THEN no log line holds the value of a cookie, and the request line shows `[Redacted]` for `set-cookie`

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

### Requirement: The line of a pool error describes the error without the database client

When a connection pool reports an error, the system SHALL log the message, the type and the stack of the error, its Postgres `code` when it has one, and the name of the pool. The line SHALL NOT hold the database client that the pool attaches to the error, nor any field of that client. Logging SHALL NOT change the error object.

#### Scenario: Postgres ends an idle connection

- GIVEN a running API with an idle connection in the main pool and one in the pool of better-auth
- WHEN PostgreSQL ends these connections
- THEN the line of each pool error holds neither the client nor any of its fields

#### Scenario: The rest of the error is kept

- GIVEN a pool error with a Postgres `code` and an attached client
- WHEN it is logged
- THEN the line holds the message, the type, the stack and the `code` of the error, and the name of the pool

#### Scenario: The error object is not changed

- GIVEN a pool with a second listener for its errors
- WHEN the pool reports an error with an attached client
- THEN the second listener gets the same error object with its client

#### Scenario: An error without a client

- GIVEN a pool error that has no attached client and no `code`
- WHEN it is logged
- THEN the line holds the message, the type and the stack of the error, and the name of the pool

### Requirement: The line of a pool error names no request

When a connection pool reports an error, the log line SHALL NOT hold `req` or any other field of a request, also when a request opened the connection. The lines that a request writes, its request line included, SHALL keep their `req`.

#### Scenario: A request opened the connection

- GIVEN a running API whose main pool holds an idle connection that a request to `GET /api/v1/health` opened
- WHEN PostgreSQL ends this connection
- THEN the line of the pool error holds no `req`

#### Scenario: The line holds only the fields of the error and of the logger

- GIVEN a pool that reports an error while the logging context of a request is active
- WHEN the error is logged
- THEN the line holds the level, the text `PostgreSQL pool error`, the error and its message, the name of the pool and the fields that the logger adds to every line, and nothing else

#### Scenario: The lines of a request keep their request

- GIVEN a running API whose database refuses connections
- WHEN a client sends `GET /api/v1/health`
- THEN the line of the failed database check and the request line both hold a `req` with the URL `/api/v1/health`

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

### Requirement: Two starts of the API at the same moment both succeed

The API SHALL apply the migrations and seed the operator in one process at a time. A start that finds another one at work SHALL wait for it and then go on.

#### Scenario: Two starts on an empty database

- GIVEN an empty database
- WHEN two processes prepare it at the same moment
- THEN neither fails
- AND there is one operator, with its role, currency and finished onboarding, and each row of the seed once

#### Scenario: Two starts on a migrated database without an operator

- GIVEN a database with all migrations and no operator
- WHEN two processes prepare it at the same moment
- THEN neither fails
- AND there is one operator, with its role, currency and finished onboarding, and each row of the seed once

### Requirement: A start repairs a seed that was interrupted

A start SHALL complete an operator that an earlier start left without its credential account, role, currency or finished onboarding. It SHALL NOT change the password of an operator that has one. The transactions and categories of a seed SHALL be stored together or not at all.

#### Scenario: The operator has no credential account

- GIVEN an operator that was stored without its credential account
- WHEN the API starts
- THEN the operator can sign in with the configured password
- AND it has its role, currency and finished onboarding

#### Scenario: The operator has no role

- GIVEN an operator with its credential account, and without its role, currency and finished onboarding
- WHEN the API starts
- THEN the operator has all three

#### Scenario: The operator changed the password

- GIVEN an operator that changed its password
- WHEN the API starts
- THEN the operator can sign in with the changed password, and not with the configured one

#### Scenario: The seed is interrupted between its rows

- GIVEN a seed that lost its database connection after it had written categories
- WHEN the seed runs again
- THEN the interrupted run left no category and no transaction
- AND every row and category of the seed is stored once

### Requirement: A bad seed file is refused before the first write of the seed

The system SHALL check every row of the seed file before the seed writes anything, the operator included. When a row is wrong, the seed SHALL fail with an error that names the file and, for every wrong field, the row and the field.

#### Scenario: A wrong field in the seed file

- GIVEN a migrated database without an operator, and a seed file whose second row has an unknown type, an impossible date, an amount that is not positive, an empty category, an unknown currency or a subcategory that is not a text
- WHEN the seed runs
- THEN it fails with an error that names row 2 and the field
- AND the database has no user, no category and no transaction

#### Scenario: Several wrong rows

- GIVEN a seed file with 51 wrong rows
- WHEN it is loaded
- THEN the error names all of them

#### Scenario: The seed file of the repository

- GIVEN the seed file of the repository
- WHEN the seed runs on an empty database
- THEN all 1880 rows are stored with the same content and the same import keys as before this check

### Requirement: The report of an import or a seed counts what that run did

The API SHALL log the report of an import or a seed only after its data is stored. The report SHALL count the transactions and categories that this run added.

#### Scenario: A run after an interrupted one

- GIVEN a seed that was interrupted after it had written categories
- WHEN the seed runs again
- THEN its report counts every transaction and category that is now stored

#### Scenario: A part of the data exists already

- GIVEN an account with some of the categories and rows of the seed
- WHEN the seed runs
- THEN its report counts only the categories and transactions that this run added, and the other rows as duplicates

#### Scenario: The data cannot be stored

- GIVEN a run whose commit fails
- WHEN it ends
- THEN no report is logged

### Requirement: The error of a failed import is the first one

An import SHALL send no further rows to the database after a statement failed, and the logged error SHALL be the one of that statement, not the `25P02` of a later one.

#### Scenario: A batch in the middle fails

- GIVEN a file with rows for three batches, whose second batch the database refuses
- WHEN the user imports it
- THEN the logged error has the code of that refusal
- AND the third batch is not sent
- AND no row of the file is stored
