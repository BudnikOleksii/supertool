# Operations

## MODIFIED Requirements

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
