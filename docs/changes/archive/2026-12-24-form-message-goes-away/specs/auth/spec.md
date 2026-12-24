# Auth

## MODIFIED Requirements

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
