## ADDED Requirements

### Requirement: A user selects recurring transactions in the list

Every row of the page "Recurring" SHALL have a checkbox. While at least one row is selected, a bar SHALL show the number of selected rules and SHALL offer to select or deselect all rows of the page, to clear the selection and to delete. The selection SHALL hold only rows that the page shows, and at most 100. The checkboxes and the bar SHALL work with the keyboard and SHALL fit a phone.

#### Scenario: The bar follows the selection

- GIVEN a list of rules without a selected row
- WHEN the user selects two rows and then clears the selection
- THEN the bar appears with the number 2, and is gone after the clear
- AND no row is selected

#### Scenario: All rows of the page are selected and deselected

- GIVEN a page with one selected row
- WHEN the user chooses to select all, and then to deselect all
- THEN first every row of the page is selected, and then none

#### Scenario: A selected rule leaves the list

- GIVEN two selected rows
- WHEN one of the rules leaves the list, for example with its own button "Delete"
- THEN the bar shows the number 1, and a bulk delete deletes only the other rule

#### Scenario: The selection has a limit

- GIVEN 100 selected rules
- WHEN one more is selected
- THEN it is not selected, and a message names the limit

#### Scenario: The rows are selected with the keyboard

- GIVEN a list of rules
- WHEN the user selects two rows and chooses "Delete" in the bar with the keyboard alone
- THEN the confirmation for two rules opens

#### Scenario: The selection on a phone

- GIVEN the list on a phone, in English or in Ukrainian
- WHEN the user selects a row
- THEN the page does not scroll sideways, the checkbox is inside its row, and the bar with its buttons is inside the screen

### Requirement: A user deletes the selected recurring transactions

"Delete" in the bar SHALL ask for a confirmation that names the number of rules and says that the transactions already created stay. "Cancel" SHALL delete nothing and keep the selection. After a confirmed delete the rules SHALL be gone from the list and nothing SHALL be selected. The status filter SHALL stay, and so SHALL the page while it still has rows; otherwise the last page SHALL be shown. When the list cannot be read after the delete, the delete SHALL count as done. A delete of no rule or of more than 100 SHALL NOT be sent to the API.

#### Scenario: Two of three rules are deleted

- GIVEN a list that is filtered by "Active", with three rules that have each created the transaction of today
- WHEN the user selects two of them, chooses "Delete" and confirms
- THEN the confirmation named two rules and said that the created transactions stay
- AND only the third rule is in the list, nothing is selected, and the filter stays
- AND the three transactions of today are still in the list of transactions

#### Scenario: The bulk delete is cancelled

- GIVEN the open confirmation for two selected rules
- WHEN the user chooses "Cancel"
- THEN the dialog closes, nothing is deleted, and both rows are still selected

#### Scenario: The page still has rows after the bulk delete

- GIVEN the second page of the active rules, with three rules
- WHEN the user deletes two of them at once
- THEN the second page of the active rules is still shown

#### Scenario: All rows of the last page are deleted at once

- GIVEN the second and last page of the active rules
- WHEN the user selects all its rows and deletes them
- THEN the first page of the active rules is shown

#### Scenario: The number of rules is not allowed

- GIVEN a delete of no rule or of 101 rules
- WHEN it is requested from the page
- THEN it is refused, and the API gets no request

### Requirement: The bulk delete of recurring transactions says what it did not delete

When some of the selected rules no longer exist, the dialog SHALL close and a message SHALL say how many rules were deleted and how many were not. This message SHALL be visible also when the page has changed or the list has become empty through the delete, and SHALL go away when the user opens the confirmation again, clears the selection or changes the status filter; a change of the page by hand SHALL leave it. When none was deleted, the dialog SHALL stay open and say so, and the list SHALL be read again when the user closes it. In both cases nothing SHALL stay selected. The dialog SHALL NOT close while the delete runs. When the request fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended, and the rows SHALL stay selected. A message in the dialog SHALL go away when the user confirms again, before the answer comes, and when the dialog is opened again.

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
