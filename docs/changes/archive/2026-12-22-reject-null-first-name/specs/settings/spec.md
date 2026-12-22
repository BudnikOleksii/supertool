# Settings: delta for #123

## ADDED Requirements

### Requirement: A null first name is rejected

The system SHALL reject a profile update whose `firstName` is `null` with the validation error, and SHALL leave the stored profile unchanged.

#### Scenario: A null first name is rejected

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/users/me` still returns `firstName: "Ann"`, `lastName: "Smith"` and `name: "Ann Smith"`

## MODIFIED Requirements

### Requirement: A cleared last name is stored as no last name

The system SHALL store a `lastName` that is `null`, or empty after trimming, as `NULL`, the same value sign-up stores for a user without a last name, and SHALL return it as `null`.

#### Scenario: A whitespace-only last name clears the last name

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with `lastName: "  "`
- THEN the response is 200 with `lastName: null`
- AND a following `GET /api/v1/users/me` returns `lastName: null`, `firstName: "Ann"` and `name: "Ann"`

#### Scenario: An empty last name clears the last name

- GIVEN a signed-in user whose stored last name is `"Smith"`
- WHEN the profile is updated with `lastName: ""`
- THEN the last name is written as `NULL`, not as an empty string

#### Scenario: A null last name clears the last name

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with `lastName: null`
- THEN the response is 200 with `lastName: null` and `name: "Ann"`
- AND a following `GET /api/v1/users/me` returns `lastName: null`, `firstName: "Ann"` and `name: "Ann"`
