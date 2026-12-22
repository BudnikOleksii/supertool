# Operations: delta for #157

## ADDED Requirements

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
