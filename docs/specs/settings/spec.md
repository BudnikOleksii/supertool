# Settings

## Purpose

The settings area of a signed-in user: the profile (names, locale, default currency), changing the password and deleting the account. This file holds the requirements added by stories so far; the baseline requirements of the area are added by the ARCH-08 slice migrations.

## Requirements

### Requirement: Profile names are trimmed before they are validated and stored

When a user updates the profile through `PATCH /api/v1/users/me`, the system SHALL remove the leading and trailing whitespace of `firstName` and `lastName` before validating them, and SHALL store and return the trimmed values.

#### Scenario: Padded names are stored trimmed

- GIVEN a signed-in user
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: "  Ann "` and `lastName: " Smith  "`
- THEN the response is 200 with `firstName: "Ann"` and `lastName: "Smith"`
- AND a following `GET /api/v1/users/me` returns `firstName: "Ann"` and `lastName: "Smith"`

#### Scenario: A whitespace-only first name is rejected

- GIVEN a signed-in user whose stored first name is `"Ann"`
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: "   "`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/users/me` still returns `firstName: "Ann"`

#### Scenario: The length limit applies to the trimmed value

- GIVEN a first name of exactly the maximum length, surrounded by spaces
- WHEN the update payload is validated
- THEN it is accepted and the value is the name without the surrounding spaces

### Requirement: A null first name is rejected

The system SHALL reject a profile update whose `firstName` is `null` with the validation error, and SHALL leave the stored profile unchanged.

#### Scenario: A null first name is rejected

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/users/me` still returns `firstName: "Ann"`, `lastName: "Smith"` and `name: "Ann Smith"`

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

### Requirement: A name field left out of a profile update keeps its stored value

The system SHALL leave a stored `firstName` or `lastName` unchanged when the update request does not contain that field, and SHALL compose the display name from the stored value of the field that was left out.

#### Scenario: Only the first name is sent

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with only `firstName: "  Anna "`
- THEN the response is 200 with `firstName: "Anna"`, `lastName: "Smith"` and `name: "Anna Smith"`

#### Scenario: No name field is sent

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with only `locale: "uk"`
- THEN `firstName`, `lastName` and `name` are returned unchanged

### Requirement: The display name is composed from the trimmed name parts

The system SHALL compose `name` from the trimmed first name and, when there is one, the trimmed last name, joined by one space, so that surrounding whitespace in the submitted fields never produces a leading, trailing or double space in `name`.

#### Scenario: Padded names compose a clean display name

- GIVEN a signed-in user
- WHEN the user sends `PATCH /api/v1/users/me` with `firstName: "  Ann "` and `lastName: " Smith  "`
- THEN `name` is `"Ann Smith"` in the response and in a following `GET /api/v1/users/me`

#### Scenario: A cleared last name leaves no trailing space

- GIVEN a signed-in user whose stored name is first name `"Ann"`, last name `"Smith"`
- WHEN the user sends `PATCH /api/v1/users/me` with `lastName: "  "`
- THEN `name` is `"Ann"`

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

### Requirement: A signed-in user changes the password

The settings SHALL let the user set a new password with the current one. The form SHALL ask for the new password twice, SHALL accept a new password of at least 8 characters, and SHALL show a message under every field that breaks a rule, without a request. After the change the old password no longer works.

#### Scenario: The password is changed

- GIVEN a signed-in user
- WHEN the user submits the right current password and a valid new one, typed twice
- THEN the message "Your password has been updated." is shown and the three fields are empty
- AND the user can sign in with the new password and not with the old one

#### Scenario: The current password is wrong

- GIVEN a signed-in user
- WHEN the user submits a wrong current password
- THEN the message "Your current password is incorrect" is shown

#### Scenario: The new password is too short

- GIVEN a new password of fewer than 8 characters
- WHEN the user submits the form
- THEN the field says that the password must be at least 8 characters, and no request is sent

#### Scenario: The two new passwords differ

- GIVEN a confirmation that differs from the new password
- WHEN the user submits the form
- THEN the message "Passwords do not match" is shown and no request is sent

#### Scenario: The button is clicked twice

- GIVEN a valid change-password form
- WHEN the user double-clicks its button
- THEN one request is sent

### Requirement: The change-password form shows only the result of the last submit

A submit of the change-password form SHALL first remove the message of the submit before it, the success as well as the error, also when a field breaks a rule and no request is sent.

#### Scenario: An invalid submit follows a success

- GIVEN a form that shows "Your password has been updated."
- WHEN the user submits two new passwords that differ
- THEN the message of the success is gone and "Passwords do not match" is shown

#### Scenario: An invalid submit follows an error

- GIVEN a form that shows "Your current password is incorrect"
- WHEN the user submits two new passwords that differ
- THEN that message is gone and "Passwords do not match" is shown

#### Scenario: A failure follows a success

- GIVEN a form that shows "Your password has been updated."
- WHEN the user submits a wrong current password
- THEN only the error is shown

### Requirement: The passwords of the change-password form stay in their fields

The rule "A password stays in its field" of [auth](../auth/spec.md) SHALL hold for all three passwords of this form, after a success, after an error and after a submit that breaks a rule.

#### Scenario: The form was submitted

- GIVEN three typed passwords
- WHEN the change succeeds, fails, or the confirmation differs
- THEN neither the page, nor the console, nor the address holds one of them

### Requirement: A password change without an answer from the API can be tried again

When the request of a password change gets no answer from the API, the system SHALL show the generic error message of the form, SHALL NOT show the success message, and SHALL enable the submit button again.

#### Scenario: The request gets no answer

- GIVEN a signed-in user who filled in the change-password form with valid values
- WHEN the user submits the form and the request fails without an answer
- THEN the form shows "Something went wrong. Please try again."
- AND it does not show "Your password has been updated."
- AND the "Change password" button is enabled

### Requirement: Deleting the account removes the session cookies

When an account is deleted, the system SHALL remove every session cookie of the user from the browser, including the ones whose name starts with `__Secure-` or `__Host-`, and SHALL keep the cookies that do not belong to the session.

#### Scenario: Prefixed and unprefixed session cookies are removed

- GIVEN a signed-in user whose browser holds a session cookie without a prefix, one with the prefix `__Secure-`, one with the prefix `__Host-`, and a cookie that does not belong to the session
- WHEN the user deletes the account
- THEN the user is on the sign-in page
- AND the browser holds none of the three session cookies
- AND it still holds the other cookie

### Requirement: An expired session in the settings is shown with a link to sign-in

When the session of the user ended before a profile update, a password change or an account delete is submitted, the system SHALL show a message that the session has expired with a link to sign-in, SHALL NOT leave the page by itself, SHALL keep the typed values, and SHALL change nothing.

#### Scenario: The profile form keeps the typed name

- GIVEN a user who typed a new first name on the settings page and whose session ended after that
- WHEN the user saves the profile
- THEN the form shows "Your session has expired. Sign in again to continue."
- AND the typed first name is still in the field
- AND the link "Sign in" leads to the sign-in page

#### Scenario: The password is not changed

- GIVEN a user who filled in the change-password form and whose session ended after that
- WHEN the user submits the form
- THEN the form shows the message with the link and keeps the typed values
- AND the user can sign in with the old password

#### Scenario: The account is not deleted

- GIVEN a user who confirmed the email in the delete-account dialog and whose session ended after that
- WHEN the user confirms the delete
- THEN the dialog stays open and shows the message with the link
- AND the user can sign in to the account
