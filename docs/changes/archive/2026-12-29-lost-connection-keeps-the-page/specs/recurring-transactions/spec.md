## MODIFIED Requirements

### Requirement: The row tells why a pause or a resume failed

While a pause or a resume runs, its button SHALL be disabled. When it fails, the row SHALL keep its values and show a message, or a link to sign-in when the session has ended. A request that gets no answer, for example because the connection is lost, SHALL count as failed, and the page SHALL stay. A rule that no longer exists and a rule that is already finished SHALL each get a message that says so. The message SHALL go away as soon as the user presses the button again.

#### Scenario: The pause is running

- GIVEN the row of an active rule
- WHEN the user chooses "Pause" and the answer is not there yet
- THEN the button is disabled

#### Scenario: The pause or the resume fails

- GIVEN the row of an active or a paused rule
- WHEN its pause or resume fails
- THEN the row shows a message and the same status and next date as before, and the button can be pressed again

#### Scenario: The connection is lost during a pause or a resume

- GIVEN the row of an active or a paused rule and a lost connection
- WHEN the user chooses "Pause" or "Resume"
- THEN the page stays, and the row keeps its status and shows a message
- AND when the connection is back, the user can press the button again and the status changes

#### Scenario: The session has ended before the pause

- GIVEN a user whose session has ended while the list was open
- WHEN the user chooses "Pause" or "Resume"
- THEN the row shows a link to sign-in

#### Scenario: The rule was deleted in another tab

- GIVEN a list with a rule that was deleted in another tab
- WHEN the user chooses "Pause" or "Resume" in its row
- THEN the message says that the recurring transaction no longer exists

#### Scenario: The rule is finished in the meantime

- GIVEN a list that shows a rule as active or paused, and the rule is finished by now
- WHEN the user chooses "Pause" or "Resume"
- THEN the message says that the recurring transaction is already finished

#### Scenario: The user tries again

- GIVEN a row with the message of a failed pause
- WHEN the user chooses "Pause" again
- THEN the old message is gone before the answer comes

### Requirement: The confirmation tells why a recurring transaction was not deleted

The confirmation SHALL NOT close while the delete runs. When the delete fails, it SHALL stay open with a message, or with a link to sign-in when the session has ended. A request that gets no answer, for example because the connection is lost, SHALL count as failed, and the page SHALL stay. A rule that no longer exists SHALL get a message that says so. The message SHALL go away when the user confirms again and when the dialog is opened again.

#### Scenario: The delete is running

- GIVEN a confirmed delete whose answer is not there yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open

#### Scenario: The delete fails

- GIVEN the open confirmation of a rule
- WHEN the user confirms and the delete fails
- THEN the dialog stays open with a message, and the rule is still in the list

#### Scenario: The connection is lost during the delete

- GIVEN the open confirmation of a rule and a lost connection
- WHEN the user confirms
- THEN the page stays, and the dialog stays open with a message
- AND when the connection is back, the user can confirm again and the rule is deleted

#### Scenario: The session has ended before the delete

- GIVEN a user whose session has ended while the list was open
- WHEN the user confirms a delete
- THEN the dialog stays open with a link to sign-in

#### Scenario: The deleted rule no longer exists

- GIVEN a list with a rule that was deleted in another tab
- WHEN the user confirms its delete
- THEN the dialog stays open and says that the recurring transaction no longer exists

#### Scenario: The message goes away

- GIVEN a dialog with the message of a failed delete
- WHEN the user confirms again, or closes the dialog and opens it again
- THEN the old message is gone

### Requirement: The bulk delete of recurring transactions says what it did not delete

When some of the selected rules no longer exist, the dialog SHALL close and a message SHALL say how many rules were deleted and how many were not. This message SHALL be visible also when the page has changed or the list has become empty through the delete, and SHALL go away when the user opens the confirmation again, clears the selection or changes the status filter; a change of the page by hand SHALL leave it. When none was deleted, the dialog SHALL stay open and say so, and the list SHALL be read again when the user closes it. In both cases nothing SHALL stay selected. The dialog SHALL NOT close while the delete runs. When the request fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended, and the rows SHALL stay selected. A message in the dialog SHALL go away when the user confirms again, before the answer comes, and when the dialog is opened again. When the dialog stays open after a bulk delete that failed, the focus SHALL be on its confirm button again, unless the user moved it in the meantime.

#### Scenario: Some rules no longer exist

- GIVEN two selected rules, the only ones of the list, one of them deleted in another tab
- WHEN the user confirms the delete
- THEN the dialog closes, and a message says that one was deleted and one was not
- AND the message is visible above the text that there are no rules

#### Scenario: The message stays when the page changes

- GIVEN the last page, on which all rules are selected and one of them no longer exists
- WHEN the user confirms the delete and the page before is shown
- THEN the message with both numbers is still there

#### Scenario: The status filter is changed after a message

- GIVEN a list with the message of a bulk delete
- WHEN the user chooses another status
- THEN the message is gone

#### Scenario: None of the rules exists

- GIVEN two selected rules that were both deleted in another tab
- WHEN the user confirms the delete, and then closes the dialog
- THEN the dialog stayed open and said that none was deleted, and no row was selected
- AND the list is read again after the close

#### Scenario: The bulk delete is running

- GIVEN a confirmed bulk delete whose answer is not there yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open

#### Scenario: The request of the bulk delete fails

- GIVEN the open confirmation for two selected rules
- WHEN the user confirms and the request fails, or the session has ended
- THEN the dialog stays open with a message, or with a link to sign-in
- AND both rows are still selected

#### Scenario: The message of the dialog goes away

- GIVEN the dialog with the message of a failed bulk delete
- WHEN the user confirms again, or closes the dialog and opens it again
- THEN the old message is gone

#### Scenario: The focus after a failed bulk delete

- GIVEN a bulk delete that the user confirmed with the keyboard
- WHEN it fails and the dialog stays open
- THEN the focus is on the confirm button

#### Scenario: The user moved the focus during the bulk delete

- GIVEN a confirmed bulk delete that has not been answered
- WHEN the user moves the focus to another element and the delete fails
- THEN the focus stays on that element
