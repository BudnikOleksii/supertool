# Settings

## Purpose

The settings area of a signed-in user: the profile (names, locale, default currency), changing the password and deleting the account.

## Requirements

### Requirement: The profile form shows and saves the settings of the user

The settings page SHALL show the first name, the last name, the language and the default currency of the signed-in user in a form, and SHALL save them together. The default currency belongs to Money Tracker: the settings page of Health and Food SHALL NOT show or mention it, and its save SHALL NOT send it. After a save the form SHALL say so, and the rest of the platform SHALL show the new name. When the save fails, the form SHALL show a message and keep the typed values. The message of the last request, the success as well as the error, SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: The names are changed

- GIVEN a signed-in user on the settings page
- WHEN the user changes the first and the last name and saves
- THEN the form shows "Your profile has been updated."
- AND the header shows the new name

#### Scenario: The names are changed in Health and Food

- GIVEN a signed-in user with or without a default currency, on the settings page of Health and Food
- WHEN the user changes the first name and saves
- THEN the request contains no currency, and the stored one does not change
- AND Money Tracker shows the new name on the next page that opens

#### Scenario: The onboarding is not finished

- GIVEN a user who has not finished the onboarding of Money Tracker
- WHEN the user opens the settings page of Health and Food and saves
- THEN the page is shown and the profile is saved
- AND Money Tracker still leads the user to the onboarding

#### Scenario: The save fails

- GIVEN a signed-in user on the settings page
- WHEN the user saves and the request fails
- THEN the form shows an error message instead of "Your profile has been updated."

#### Scenario: The user saves again

- GIVEN the profile form with the message of a failed save, or with "Your profile has been updated."
- WHEN the user saves again and the new request still runs
- THEN the form shows no message

#### Scenario: The next save breaks a rule of a field

- GIVEN the profile form with the message of a failed save, or with "Your profile has been updated."
- WHEN the user clears the first name and saves
- THEN the old message is gone and the form shows "Enter your first name."
- AND no request is sent

#### Scenario: The next save fails as well

- GIVEN the profile form with the message of a failed save
- WHEN the user saves again and the new request fails, with the same or another reason
- THEN the form shows only the message of the new failure

#### Scenario: The typed names stay after a failed save

- GIVEN the profile form with a changed first and last name
- WHEN the user saves and the request fails
- THEN both fields keep the typed names

### Requirement: The profile form checks the names before it sends them

The form SHALL require a first name, and SHALL reject a first or a last name of more than 100 characters without the spaces around it. A user who has no stored first name SHALL still be able to save the language and the currency: while both names stay as they are stored, the first name is not required, and the request contains no name, so the display name does not change.

#### Scenario: The first name is cleared

- GIVEN a user with a stored first name
- WHEN the user clears it and saves
- THEN the form shows "Enter your first name." and sends nothing

#### Scenario: A name is too long

- GIVEN a signed-in user on the settings page
- WHEN the user types a first or a last name of 101 characters and saves
- THEN the form shows "Use at most 100 characters." and sends nothing

#### Scenario: A user without a first name saves other settings

- GIVEN a user whose stored first and last name are empty
- WHEN the user saves the form without touching the names
- THEN the language and the currency are saved, and the request contains no name

#### Scenario: A user without a first name types a last name

- GIVEN a user whose stored first and last name are empty
- WHEN the user types only a last name and saves
- THEN the form shows "Enter your first name." and sends nothing

### Requirement: A save of the profile without an answer can be tried again

When the save of the profile gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while the profile is saved

- GIVEN the profile form with a changed first and last name, and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed names
- AND it does not show "Your profile has been updated."
- AND the "Save changes" button is enabled

#### Scenario: The connection is back

- GIVEN the profile form with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the form shows "Your profile has been updated."

### Requirement: The language of the user is saved when the user switches it

The system SHALL save the chosen language to the profile when a signed-in user switches it in the header, and SHALL reject a language that the platform does not support.

#### Scenario: The language is saved alone

- GIVEN a signed-in user
- WHEN the user switches the language
- THEN the request that saves it contains only the language

#### Scenario: An unknown language is rejected

- GIVEN a request with a language that the platform does not support
- WHEN it reaches the server action
- THEN it is rejected and the profile does not change

### Requirement: The account is deleted after the user types the email

The settings page of each tool SHALL offer to delete the account in a dialog that asks for the email of the account. The page and the dialog SHALL say that this deletes the account and all data of Money Tracker and of Health and Food, and that it cannot be undone. The delete SHALL start only when the typed value is that email, with the button or with the Enter key, and SHALL be sent once: it can be sent again only after it failed. After it the user is on the sign-in page and cannot sign in with the old credentials. While the delete runs, Escape and a click outside SHALL NOT close the dialog. When the delete fails, the dialog SHALL stay open with a message, and the user can try again.

#### Scenario: Another email is typed

- GIVEN the open delete dialog
- WHEN the user types another email
- THEN "Email address does not match." is shown and the button is disabled

#### Scenario: The account is deleted

- GIVEN the open delete dialog
- WHEN the user types the email of the account and confirms
- THEN the user is on the sign-in page
- AND signing in with the old credentials fails

#### Scenario: The account is deleted in Health and Food

- GIVEN a signed-in user who confirmed the delete in Health and Food
- WHEN the account is deleted
- THEN the sign-in page of Health and Food is shown
- AND Money Tracker shows its sign-in page and refuses the old credentials

#### Scenario: Enter is pressed twice

- GIVEN the open delete dialog with the email of the account
- WHEN the user presses Enter again before the sign-in page replaces the form
- THEN one request is sent

#### Scenario: The user tries to close the dialog during the delete

- GIVEN a confirmed delete whose answer is not there yet
- WHEN the user presses Escape or clicks outside the dialog
- THEN the dialog stays open
- AND when the delete fails after that, the dialog shows the message

#### Scenario: The delete fails

- GIVEN a confirmed delete
- WHEN the request fails
- THEN the dialog stays open with a message
- AND the next confirmation sends the delete again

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

### Requirement: The currency field of the profile form opens from the keyboard

ArrowDown, Enter and Space on the closed currency field of the profile form SHALL open its list and highlight the chosen currency, or the first one when none is chosen. A click SHALL open the list without a highlight. The field SHALL say whether its list is open.

#### Scenario: The default currency is highlighted

- GIVEN the profile form of a user with a default currency
- WHEN the user presses ArrowDown on the currency field
- THEN the list is open and the default currency is highlighted
- AND the field says that its list is open

### Requirement: The focus is on the confirm button after a failed delete of the account

When the delete of the account fails or gets no answer, and the confirm button lost the keyboard focus because of the request, the system SHALL put the focus back on the confirm button of the open dialog. A focus on another element, for example on the email field from which the user confirmed with the Enter key, SHALL stay there.

#### Scenario: The focus after a failed delete of the account

- GIVEN the open delete dialog with the email of the account
- WHEN the user confirms with the button and the delete fails or gets no answer
- THEN the dialog stays open with a message
- AND the focus is on the confirm button

#### Scenario: The user confirms from the email field

- GIVEN the open delete dialog with the email of the account and the focus in the email field
- WHEN the user presses Enter and the delete fails
- THEN the focus stays in the email field
