## ADDED Requirements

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
