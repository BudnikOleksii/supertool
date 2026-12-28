# Auth

## ADDED Requirements

### Requirement: The server checks the names of a sign-up

When the system gets a sign-up request, it SHALL remove the spaces around `firstName` and `lastName` and store the trimmed names. It SHALL accept and refuse the same names as `PATCH /api/v1/users/me`: a first name of 1 to 100 characters, a last name of at most 100 characters, and neither with the character U+0000. A last name that is missing, `null` or empty after the trim SHALL be stored as `NULL`. The system SHALL compose the display name from the two stored names and SHALL NOT store the `name` of the request. A refused sign-up SHALL answer 400 and SHALL create no user, no account and no session. These rules SHALL NOT apply to the operator that the API creates at its start.

#### Scenario: Padded names are stored trimmed

- GIVEN an email that is not registered
- WHEN a sign-up request holds `firstName: "  Ann "` and `lastName: " Smith  "`
- THEN the account is created with the first name `Ann`, the last name `Smith` and the display name `Ann Smith`

#### Scenario: The last name is only spaces

- GIVEN an email that is not registered
- WHEN a sign-up request holds `firstName: "Ann"` and `lastName: "  "`
- THEN the account is created with no last name and the display name `Ann`

#### Scenario: The request holds another display name

- GIVEN an email that is not registered
- WHEN a sign-up request holds `firstName: "Ann"`, `lastName: "Smith"` and a `name` that is a different or a far too long text
- THEN the account is created with the display name `Ann Smith`

#### Scenario: The first name is refused

- GIVEN an email that is not registered
- WHEN a sign-up request holds a first name that is missing, `null`, not a text, empty, only spaces, longer than 100 characters or has the character U+0000
- THEN the answer is 400 and sets no session cookie
- AND no user, no account and no session is created

#### Scenario: The last name is refused

- GIVEN an email that is not registered
- WHEN a sign-up request holds a last name that is not a text, is longer than 100 characters or has the character U+0000
- THEN the answer is 400 with the code `VALIDATION_ERROR` and sets no session cookie
- AND no user, no account and no session is created

#### Scenario: Sign-up and the profile follow the same rules

- GIVEN a first or a last name, for example one of 100 or of 101 characters or emojis
- WHEN it is sent in a sign-up request and in `PATCH /api/v1/users/me`
- THEN both store the same names, or both answer 400

#### Scenario: The operator has a long name

- GIVEN a database without an operator and a configured operator name of more than 100 characters
- WHEN the API creates the operator at its start
- THEN the operator is created with the configured name
