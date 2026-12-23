# Settings: delta for #198

## MODIFIED Requirements

### Requirement: The display name is composed from the trimmed name parts

When a profile update contains `firstName` or `lastName`, the system SHALL compose `name` from the first name and the last name so that `name` has no whitespace at its ends and every run of whitespace between two words is one space, whichever part it came from and whether that part was submitted or already stored. A part that is empty, only whitespace, `null` or missing SHALL add nothing to `name`, not even a space. Composing `name` SHALL NOT change `firstName` or `lastName`: whitespace inside a submitted part, and a stored part that the request leaves out, stay as they are.

#### Scenario: Padded names compose a clean display name

- GIVEN a signed-in user
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: "  Ann "` and `lastName: " Smith  "`
- THEN `name` is `"Ann Smith"` in the response and in a following `GET /api/v1/users/me`

#### Scenario: A cleared last name leaves no trailing space

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with `lastName: "  "`
- THEN `name` is `"Ann"`

#### Scenario: Whitespace inside the parts becomes one space in the display name only

- GIVEN a signed-in user
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: "Ann  Marie"` and `lastName: "van   Dyke"`
- THEN the response is 200 with `firstName: "Ann  Marie"`, `lastName: "van   Dyke"` and `name: "Ann Marie van Dyke"`
- AND a following `GET /api/v1/users/me` returns the same three values

#### Scenario: A stored last name with whitespace around it composes a clean display name

- GIVEN a signed-in user whose stored last name is `" Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with only `firstName: "Anna"`
- THEN the response is 200 with `firstName: "Anna"`, `lastName: " Smith"` and `name: "Anna Smith"`
- AND a following `GET /api/v1/users/me` returns the same three values

#### Scenario: A stored last name of only whitespace adds nothing

- GIVEN a user whose stored last name is `"  "`
- WHEN the profile is updated with only `firstName: "Anna"`
- THEN `name` is written as `"Anna"`
