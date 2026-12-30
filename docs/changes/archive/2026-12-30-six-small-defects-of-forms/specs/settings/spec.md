# Delta: settings

## MODIFIED Requirements

### Requirement: The account is deleted after the user types the email

The settings page SHALL offer to delete the account in a dialog that asks for the email of the account. The delete SHALL start only when the typed value is that email, with the button or with the Enter key, and SHALL be sent once: it can be sent again only after it failed. After it the user is on the sign-in page and cannot sign in with the old credentials. While the delete runs, Escape and a click outside SHALL NOT close the dialog. When the delete fails, the dialog SHALL stay open with a message, and the user can try again.

#### Scenario: Another email is typed

- GIVEN the open delete dialog
- WHEN the user types another email
- THEN "Email address does not match." is shown and the button is disabled

#### Scenario: The account is deleted

- GIVEN the open delete dialog
- WHEN the user types the email of the account and confirms
- THEN the user is on the sign-in page
- AND signing in with the old credentials fails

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
