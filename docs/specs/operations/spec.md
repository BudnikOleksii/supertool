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
