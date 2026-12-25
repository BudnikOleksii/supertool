# Transactions

## MODIFIED Requirements

### Requirement: A transaction is deleted only after a confirmation

Before it deletes a transaction, the system SHALL ask for a confirmation in a dialog that names the amount and the date of the transaction. The system SHALL delete nothing when the user cancels. When the delete fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended; the message SHALL be gone when the dialog is opened again. The message SHALL also go away as soon as the user confirms again, before the new request ends. When the new request fails as well, its message SHALL be shown.

#### Scenario: The user confirms

- GIVEN the list of a month
- WHEN the user chooses "Delete" on a row and confirms
- THEN the transaction is deleted and the list no longer shows it

#### Scenario: The user cancels

- GIVEN the open confirmation of a transaction
- WHEN the user cancels
- THEN the dialog closes and the transaction is unchanged

#### Scenario: The transaction no longer exists

- GIVEN the open confirmation of a transaction that was deleted elsewhere
- WHEN the user confirms
- THEN the dialog stays open and says "This transaction no longer exists."

#### Scenario: The session has ended

- GIVEN the open confirmation of a transaction and a session that has ended
- WHEN the user confirms
- THEN the dialog stays open and shows that the session has expired, with a link to sign-in

#### Scenario: The dialog is opened again after an error

- GIVEN a confirmation that shows an error
- WHEN the user cancels it and chooses "Delete" again
- THEN the dialog shows no error

#### Scenario: The user confirms again after an error

- GIVEN a confirmation that shows the message of a failed request
- WHEN the user confirms again and the new request still runs
- THEN the dialog stays open and shows no message

#### Scenario: The next request fails as well

- GIVEN a confirmation that shows the message of a failed request
- WHEN the user confirms again and the new request fails
- THEN the dialog stays open and shows only the message of the new failure
