## MODIFIED Requirements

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
