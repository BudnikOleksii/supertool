## MODIFIED Requirements

### Requirement: A bulk delete says what it could not delete

A transaction that no longer exists cannot be deleted. When only a part of the selection was deleted, the system SHALL close the dialog and show how many were deleted and how many were not. This message SHALL be visible also when the page has changed or the list has become empty through the delete, and SHALL go away when the user opens the confirmation again, clears the selection or changes the month, a filter, the search or the sort order; a change of the page by hand SHALL leave it. When none was deleted, the dialog SHALL stay open and say so. In both cases nothing SHALL stay selected, because a second try cannot succeed. When the request itself fails or gets no answer, for example because the connection is lost, the page SHALL stay, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended, and the rows SHALL stay selected. A message in the dialog SHALL go away as soon as the user confirms again, before the new request ends; when the new request fails as well, its message SHALL be shown, also when it is the same as before. The message SHALL be gone when the dialog is opened again. When the dialog stays open after a bulk delete that failed, the focus SHALL be on its confirm button again, unless the user moved it in the meantime.

#### Scenario: A part was deleted

- GIVEN two selected rows, one of them deleted elsewhere
- WHEN the user confirms the delete
- THEN the dialog closes, a message says that one was deleted and one was not
- AND no row is selected

#### Scenario: The list is empty after a part was deleted

- GIVEN a list whose rows are all selected, one of them deleted elsewhere
- WHEN the user confirms the delete
- THEN the message with both numbers is visible above the text of the empty list

#### Scenario: The page is empty after a part was deleted

- GIVEN the last page of a filtered list, on which all rows are selected and one of them was deleted elsewhere
- WHEN the user confirms the delete
- THEN the page before is shown with the same filter
- AND the message with both numbers is visible

#### Scenario: The view is changed after a message

- GIVEN a list with the message of a bulk delete
- WHEN the user opens another month or changes a filter
- THEN the message is gone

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

#### Scenario: The connection is lost during the bulk delete

- GIVEN two selected rows and a lost connection
- WHEN the user confirms the delete
- THEN the page stays, and the dialog stays open with a message
- AND both rows stay selected
- AND when the connection is back, the user can confirm again and both transactions are deleted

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

#### Scenario: The focus after a failed bulk delete

- GIVEN a bulk delete that the user confirmed with the keyboard
- WHEN it fails and the dialog stays open
- THEN the focus is on the confirm button

#### Scenario: The user moved the focus during the bulk delete

- GIVEN a confirmed bulk delete that has not been answered
- WHEN the user moves the focus to another element and the delete fails
- THEN the focus stays on that element
