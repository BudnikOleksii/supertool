# Auth

## Purpose

Creating an account, signing in and signing out. Changing the password belongs to [settings](../settings/spec.md), the first steps of a new account to [onboarding](../onboarding/spec.md).

## Requirements

### Requirement: A page of the app needs a session

The system SHALL send a visitor without a session from every protected page to sign-in, in the language of the address. A session that the server ended counts as no session.

#### Scenario: A signed-out visitor opens a protected page

- GIVEN a visitor without a session
- WHEN the visitor opens the dashboard
- THEN the sign-in page is shown

#### Scenario: A signed-out visitor opens Health and Food

- GIVEN a visitor without a session
- WHEN the visitor opens the start address or another page of Health and Food
- THEN the sign-in page of Health and Food is shown, because this tool has no landing page

#### Scenario: The language of the address is kept

- GIVEN a visitor without a session
- WHEN the visitor opens a protected page under `/uk`
- THEN the sign-in page under `/uk` is shown

#### Scenario: The session ended on the server

- GIVEN a user whose session was ended in another browser
- WHEN the user opens a page of the app
- THEN the sign-in page is shown

### Requirement: A visitor creates an account

The sign-up form SHALL ask for a first name, a last name, an email and a password. The last name is optional. The form SHALL remove the spaces around both names, SHALL accept names of 1 to 100 characters after that, a valid email and a password of at least 8 characters, and SHALL show a message under every field that breaks a rule, without a request. After a sign-up the user is signed in; Money Tracker then shows its onboarding, Health and Food the diary.

#### Scenario: An account is created

- GIVEN a visitor with an email that is not registered
- WHEN the visitor submits a valid sign-up form of Money Tracker
- THEN the user is signed in and onboarding is shown

#### Scenario: An account is created in Health and Food

- GIVEN a visitor with an email that is not registered
- WHEN the visitor submits a valid sign-up form of Health and Food
- THEN the user is signed in and the diary is shown

#### Scenario: The form is empty

- GIVEN the empty sign-up form
- WHEN the visitor submits it
- THEN the first name, the email and the password have a message
- AND no request is sent

#### Scenario: A name is too long

- GIVEN a first name or a last name of more than 100 characters
- WHEN the visitor submits the form
- THEN the field says that the name must be at most 100 characters
- AND no request is sent

#### Scenario: A name of the maximum length has spaces around it

- GIVEN a first name and a last name of 100 characters, each with spaces around it
- WHEN the visitor submits the form
- THEN both names are sent without the spaces

#### Scenario: The last name is left out

- GIVEN a valid sign-up form without a last name
- WHEN the visitor submits it
- THEN the account is created with the first name as its display name

#### Scenario: A name has several spaces between its words

- GIVEN the first name "Ann  Marie" and the last name "Smith"
- WHEN the visitor submits the form
- THEN the display name of the account is "Ann Marie Smith", with one space between the words

#### Scenario: The email is already registered

- GIVEN an email that belongs to an account
- WHEN the visitor signs up with it
- THEN the message "An account with this email already exists" is shown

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

### Requirement: The language of a sign-up becomes the language of the account

The system SHALL save the language of the sign-up page to the new profile, and SHALL open the app in the saved language at the next sign-in. A sign-up without a language, or with a value that is not a supported language, SHALL create the account with English. A sign-up SHALL NOT set the role, the default currency or the state of the onboarding.

#### Scenario: A sign-in opens the saved language

- GIVEN an account that was created on the Ukrainian sign-up page
- WHEN the user signs in on the English sign-in page of a browser that knows no language yet
- THEN the app opens in Ukrainian

#### Scenario: The language is missing or not supported

- GIVEN a sign-up request with no language, with an unknown one or with a text that is far too long
- WHEN the system gets it
- THEN the account is created and its language is English

#### Scenario: The request holds other fields of the profile

- GIVEN a sign-up request that also holds a role, a default currency and a finished onboarding
- WHEN the system gets it
- THEN the account has the role of a user, no default currency and an open onboarding

### Requirement: A user signs in with an email and a password

The system SHALL sign a user in with the email and the password of the account and open the app. A wrong email and a wrong password SHALL give the same message.

#### Scenario: The credentials are right

- GIVEN an account
- WHEN the user signs in with its email and password
- THEN the app is opened

#### Scenario: The user signs in to Health and Food

- GIVEN an account, also one that has not finished the onboarding of Money Tracker
- WHEN the user signs in on the sign-in page of Health and Food
- THEN the diary is shown

#### Scenario: The password is wrong

- GIVEN an account
- WHEN the user signs in with another password
- THEN the message "Invalid email or password" is shown and the sign-in page stays open

#### Scenario: The email is not valid

- GIVEN the sign-in form with a text that is not an email
- WHEN the user submits it
- THEN the field has a message and no request is sent

### Requirement: A failed sign-up or sign-in can be tried again

When the request fails, the form SHALL say why, SHALL stay open and SHALL enable its button again. The message SHALL go away with the next submit, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown.

#### Scenario: There is no answer

- GIVEN a valid sign-in or sign-up form
- WHEN the user submits it and the request gets no answer
- THEN the message "Something went wrong. Please try again." is shown
- AND the button is enabled

#### Scenario: Too many attempts

- GIVEN a user who tried to sign in too often
- WHEN the user tries again
- THEN the message "Too many attempts. Please try again later." is shown
- AND the button is enabled

#### Scenario: The next submit breaks a rule of a field

- GIVEN a sign-in or sign-up form with the message of a failed request
- WHEN the user submits it with a text that is not an email
- THEN the email field has a message and the message of the failed request is gone
- AND no request is sent

#### Scenario: The next submit is valid

- GIVEN a sign-in or sign-up form with the message of a failed request
- WHEN the user submits valid values and the new request still runs
- THEN the message of the failed request is gone
- AND the button is disabled

#### Scenario: The next request fails as well

- GIVEN a sign-in or sign-up form with the message of a failed request
- WHEN the user submits valid values and the new request fails
- THEN only the message of the new failure is shown
- AND the button is enabled

### Requirement: One submit sends one request

The button of the sign-in form and of the sign-up form SHALL be disabled from the moment of the submit, before the fields are checked, until the answer has arrived. After an account was created the button of the sign-up form SHALL stay disabled, so that a late click cannot report the new account as a duplicate.

#### Scenario: The button is clicked twice

- GIVEN a valid sign-in or sign-up form
- WHEN the user double-clicks its button
- THEN one request is sent

#### Scenario: A late click after a sign-up

- GIVEN an account that was just created while onboarding still loads
- WHEN the user clicks the button again
- THEN no request is sent and no error is shown

#### Scenario: The app still loads after a sign-in

- GIVEN a sign-in that succeeded
- WHEN the app is still finding out where to send the user
- THEN the button stays disabled

### Requirement: A password stays in its field

The system SHALL NOT show a typed password on the page, write it to the console of the browser, or put it into the address, also when the browser submits the form before the page is ready. This holds for sign-in, sign-up and the change of a password in the settings.

#### Scenario: A sign-in or a sign-up fails

- GIVEN a typed password
- WHEN the request fails and a message is shown
- THEN neither the page, nor the console, nor the address holds the password

#### Scenario: The browser submits the form itself

- GIVEN a page whose scripts have not loaded yet
- WHEN the browser submits a form with a password
- THEN the form is sent as a POST, so its fields are not a part of the address

### Requirement: A user signs out

The system SHALL end the session and show the sign-in page of the open tool when the user chooses "Sign out" in the user menu. The tools share one session, so it SHALL end in all of them.

#### Scenario: The user signs out

- GIVEN a signed-in user
- WHEN the user chooses "Sign out"
- THEN the sign-in page is shown
- AND the dashboard leads to sign-in

#### Scenario: The other tool after a sign-out

- GIVEN a user who signed out in one tool
- WHEN the user opens a page of the other tool
- THEN the sign-in page of that tool is shown
