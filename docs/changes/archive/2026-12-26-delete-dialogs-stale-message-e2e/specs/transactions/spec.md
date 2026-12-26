# Transactions

## MODIFIED Requirements

### Requirement: A transaction is deleted only after a confirmation

Before it deletes a transaction, the system SHALL ask for a confirmation in a dialog that names the amount and the date of the transaction. The system SHALL delete nothing when the user cancels. The dialog SHALL NOT close while the delete runs. When the delete fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended; the message SHALL be gone when the dialog is opened again. The message SHALL also go away as soon as the user confirms again, before the new request ends. When the new request fails as well, its message SHALL be shown.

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

#### Scenario: Escape or "Cancel" while the delete runs

- GIVEN a confirmed delete that has not been answered
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open until the answer comes
- AND it closes when the delete succeeds, and stays open with a message when it fails

### Requirement: A bulk delete says what it could not delete

A transaction that no longer exists cannot be deleted. When only a part of the selection was deleted, the system SHALL close the dialog and show how many were deleted and how many were not. When none was deleted, the dialog SHALL stay open and say so. In both cases nothing SHALL stay selected, because a second try cannot succeed. When the request itself fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended, and the rows SHALL stay selected. A message in the dialog SHALL go away as soon as the user confirms again, before the new request ends; when the new request fails as well, its message SHALL be shown, also when it is the same as before. The message SHALL be gone when the dialog is opened again.

#### Scenario: A part was deleted

- GIVEN two selected rows, one of them deleted elsewhere
- WHEN the user confirms the delete
- THEN the dialog closes, a message says that one was deleted and one was not
- AND no row is selected

#### Scenario: None was deleted

- GIVEN two selected rows, both deleted elsewhere
- WHEN the user confirms the delete
- THEN the dialog stays open and says that none could be deleted
- AND no row is selected

#### Scenario: The request fails

- GIVEN two selected rows
- WHEN the user confirms the delete and the request fails, or the session has ended
- THEN the dialog stays open with a message, or with a link to sign-in
- AND both rows stay selected

#### Scenario: The user confirms again after a failure

- GIVEN the dialog of a bulk delete that shows the message of the last request
- WHEN the user confirms again and the new request still runs
- THEN the dialog stays open and shows no message

#### Scenario: The next bulk delete fails as well

- GIVEN the dialog of a bulk delete that shows the message of the last request
- WHEN the user confirms again and the new request fails, for the same or for another reason
- THEN the dialog stays open and shows only the message of the new failure

#### Scenario: The dialog of a bulk delete is opened again after a failure

- GIVEN the dialog of a bulk delete that shows the message of a failed request
- WHEN the user closes it and chooses "Delete" in the bar again
- THEN the dialog shows no message

### Requirement: The selection holds only rows of the list

The selection for a bulk delete SHALL hold only rows that the list shows. A selected row that leaves the list SHALL leave the selection and its count. After a bulk delete that deleted nothing, the system SHALL read the list again when the user closes the dialog, also when a later request of the same dialog failed for another reason.

#### Scenario: A selected row is deleted with its own button

- GIVEN two selected rows
- WHEN the user deletes one of them with its own button
- THEN the bar says that one row is selected
- AND a bulk delete deletes only this one

#### Scenario: The rows were already gone

- GIVEN a selected row that was deleted elsewhere
- WHEN the user confirms the bulk delete and closes the dialog that says so
- THEN the list no longer shows the row

#### Scenario: The rows were already gone and the next request fails

- GIVEN the dialog that says that none of the rows could be deleted
- WHEN the user confirms again, the request itself fails, and the user closes the dialog
- THEN the list is read again and no longer shows the rows
