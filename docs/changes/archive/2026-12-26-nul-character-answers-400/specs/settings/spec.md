## ADDED Requirements

### Requirement: A profile name with the character U+0000 is rejected

The system SHALL reject a `PATCH /api/v1/users/me` request with status 400, the code `VALIDATION_ERROR` and a validation message that names the field, when a string field of the body holds the character U+0000, and SHALL change nothing. Other control characters SHALL NOT be a reason to reject a name.

#### Scenario: A first name or a last name with U+0000

- GIVEN a signed-in user with a stored profile
- WHEN the user sends `PATCH /api/v1/users/me` with U+0000 in `firstName` or in `lastName` and a valid change of another field
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND the stored profile is unchanged

#### Scenario: A first name with another control character

- GIVEN a signed-in user
- WHEN the user sends `PATCH /api/v1/users/me` with a first name that holds U+0001 between two letters
- THEN the response is 200 and the first name is stored unchanged
