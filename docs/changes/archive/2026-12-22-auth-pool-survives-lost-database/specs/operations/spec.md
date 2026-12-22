# Operations: delta for #162

## ADDED Requirements

### Requirement: The API process survives the loss of its database

The API process SHALL keep running when PostgreSQL ends its idle connections, and SHALL log one error for each connection that is lost this way, naming the connection pool it belonged to. When the database is reachable again, the same process SHALL serve requests that need it, sign-in included, without a restart.

#### Scenario: Postgres ends the idle connections of both pools

- GIVEN a running API with an idle connection in the main pool and one in the pool of better-auth
- WHEN PostgreSQL ends these connections
- THEN the process keeps running and `GET /api/v1/health` answers 200
- AND the log holds one error for each ended connection, with the name of its pool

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
