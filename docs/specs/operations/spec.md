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
