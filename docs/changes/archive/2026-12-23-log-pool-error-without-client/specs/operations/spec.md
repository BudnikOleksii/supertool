# Operations

## ADDED Requirements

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
