# Settings: delta for #145

## ADDED Requirements

### Requirement: A null locale, onboarding flag or default currency is rejected

The system SHALL reject a `PATCH /api/v1/users/me` request whose `locale`, `onboardingCompleted` or `defaultCurrency` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL leave the stored profile unchanged. A profile update SHALL NOT clear a stored default currency; a user who has not chosen a currency yet still has `defaultCurrency: null` in the response.

#### Scenario: A null locale is rejected

- GIVEN a signed-in user whose stored profile has `locale: "uk"`, `defaultCurrency: "UAH"` and `onboardingCompleted: true`
- WHEN the user sends `PATCH /api/v1/users/me` with `locale: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/users/me` still returns the three stored values

#### Scenario: A null onboarding flag is rejected

- GIVEN a signed-in user whose stored profile has `locale: "uk"`, `defaultCurrency: "UAH"` and `onboardingCompleted: true`
- WHEN the user sends `PATCH /api/v1/users/me` with `onboardingCompleted: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/users/me` still returns the three stored values

#### Scenario: A null default currency is rejected

- GIVEN a signed-in user whose stored profile has `locale: "uk"`, `defaultCurrency: "UAH"` and `onboardingCompleted: true`
- WHEN the user sends `PATCH /api/v1/users/me` with `defaultCurrency: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/users/me` still returns the three stored values

### Requirement: A locale, onboarding flag or default currency left out of a profile update keeps its stored value

The system SHALL leave a stored `locale`, `onboardingCompleted` or `defaultCurrency` unchanged when the update request does not contain that field.

#### Scenario: Only a name is sent

- GIVEN a signed-in user whose stored profile has `locale: "uk"`, `defaultCurrency: "UAH"` and `onboardingCompleted: true`
- WHEN the user sends `PATCH /api/v1/users/me` with only `firstName: "Anna"`
- THEN the response is 200 with `firstName: "Anna"` and the three stored values
- AND a following `GET /api/v1/users/me` returns the same
