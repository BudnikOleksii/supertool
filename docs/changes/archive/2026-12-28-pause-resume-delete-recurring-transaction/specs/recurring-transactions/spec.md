## ADDED Requirements

### Requirement: A user pauses and resumes a recurring transaction from its row

"Pause" and "Resume" in a row SHALL pause and resume the rule, and the list SHALL show the new status and the new next date without a reload. The status filter SHALL stay. When the filter still shows the rule, the page of the list that holds the rule now SHALL be shown. When the filter hides it, the rule SHALL leave the list, and the page SHALL stay while it still has rows; otherwise the last page SHALL be shown. When the list cannot be read after the change, the change SHALL stay and the user SHALL stay on the page.

#### Scenario: A rule is paused in the list

- GIVEN a list without a filter, with an active rule
- WHEN the user chooses "Pause" in its row
- THEN the row shows the status paused and no next date

#### Scenario: A rule is resumed in the list

- GIVEN a list without a filter, with a paused rule
- WHEN the user chooses "Resume" in its row
- THEN the row shows the status active and the new next date

#### Scenario: The filter hides the changed rule

- GIVEN a list that is filtered by "Active"
- WHEN the user pauses one of its rules
- THEN the rule leaves the list, and the filter stays

#### Scenario: The filter hides the last rule of the last page

- GIVEN the second and last page of the active rules, with one rule
- WHEN the user pauses it
- THEN the first page of the active rules is shown

#### Scenario: A pause moves the rule to another page

- GIVEN the first page of a list without a filter that has 51 active rules
- WHEN the user pauses one of its rules
- THEN the second page is shown, with the paused rule

#### Scenario: A pause creates the last date of the rule

- GIVEN a list that is filtered by "Active", and a rule whose last date is due but not created yet
- WHEN the user pauses it and the answer is a finished rule
- THEN the rule leaves the list, and the filter stays

#### Scenario: The list cannot be read after a pause

- GIVEN the second page of the list
- WHEN a pause succeeds and the read of the list fails
- THEN the user stays on the second page, and the rule is paused

### Requirement: The row tells why a pause or a resume failed

While a pause or a resume runs, its button SHALL be disabled. When it fails, the row SHALL keep its values and show a message, or a link to sign-in when the session has ended. A rule that no longer exists and a rule that is already finished SHALL each get a message that says so. The message SHALL go away as soon as the user presses the button again.

#### Scenario: The pause is running

- GIVEN the row of an active rule
- WHEN the user chooses "Pause" and the answer is not there yet
- THEN the button is disabled

#### Scenario: The pause or the resume fails

- GIVEN the row of an active or a paused rule
- WHEN its pause or resume fails
- THEN the row shows a message and the same status and next date as before, and the button can be pressed again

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

### Requirement: A user deletes a recurring transaction from its row

"Delete" in a row SHALL ask for a confirmation that names the amount and the interval of the rule and says that the transactions already created stay. "Cancel" SHALL delete nothing. After a confirmed delete the rule SHALL be gone from the list. The status filter SHALL stay, and so SHALL the page while it still has rows; otherwise the last page SHALL be shown.

#### Scenario: A rule is deleted from the list

- GIVEN a monthly rule that has created the transaction of today
- WHEN the user chooses "Delete" in its row and confirms
- THEN the confirmation named the amount and "monthly" and said that the created transactions stay
- AND the rule is gone from the list, and the transaction of today is still in the list of transactions

#### Scenario: The delete is cancelled

- GIVEN the open confirmation of a rule
- WHEN the user chooses "Cancel"
- THEN the dialog closes, and the rule is still in the list

#### Scenario: The page still has rows after the delete

- GIVEN the second page of the active rules, with two rules
- WHEN the user deletes one of them
- THEN the second page of the active rules is still shown

#### Scenario: The last rule of the last page is deleted

- GIVEN the second and last page of the paused rules, with one rule
- WHEN the user deletes it
- THEN the first page of the paused rules is shown

### Requirement: The confirmation tells why a recurring transaction was not deleted

The confirmation SHALL NOT close while the delete runs. When the delete fails, it SHALL stay open with a message, or with a link to sign-in when the session has ended. A rule that no longer exists SHALL get a message that says so. The message SHALL go away when the user confirms again and when the dialog is opened again.

#### Scenario: The delete is running

- GIVEN a confirmed delete whose answer is not there yet
- WHEN the user presses Escape or "Cancel"
- THEN the dialog stays open

#### Scenario: The delete fails

- GIVEN the open confirmation of a rule
- WHEN the user confirms and the delete fails
- THEN the dialog stays open with a message, and the rule is still in the list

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

## MODIFIED Requirements

### Requirement: The page "Recurring" lists the recurring transactions

The entry "Recurring" of the sidebar SHALL be a link to `/transactions/recurring`, and SHALL be marked as the current page there. The page SHALL show the rules of the user in the order of the API, at most 50 at a time. Each row SHALL show the amount with its currency, the type, the category with its parent, the note, the interval in words and the status. It SHALL show the next date and the end date only when the rule has them. The page SHALL offer a button for a new recurring transaction, also when the list is empty, and every row SHALL offer "Edit" and "Delete". The row of an active rule SHALL also offer "Pause", the row of a paused rule "Resume", and the row of a finished rule neither. The actions SHALL be visible without a hover and work with the keyboard. Opening the page SHALL change nothing.

#### Scenario: The page is opened from the sidebar

- GIVEN a signed-in user on the dashboard
- WHEN the user opens the group "Transactions" and chooses "Recurring"
- THEN `/transactions/recurring` opens with the rules of the user, the nearest next date first
- AND "Recurring" is the only entry that is marked as the current page

#### Scenario: A rule with all values

- GIVEN an active rule every 2 weeks with a note, an end date and a category that has a parent
- WHEN the user looks at its row
- THEN the row shows the amount with its currency, the type, the parent and the category, the note, "every 2 weeks", the status, the next date and the end date

#### Scenario: A rule without a next date

- GIVEN a paused and a finished rule
- WHEN the user looks at their rows
- THEN each row shows its status and no next date

#### Scenario: The interval in words

- GIVEN rules every 1 month, every 2 weeks, every 5 weeks and every 21 days
- WHEN the user opens the page in English and in Ukrainian
- THEN they are "monthly", "every 2 weeks", "every 5 weeks" and "every 21 days" in English
- AND "щомісяця", "кожні 2 тижні", "кожні 5 тижнів" and "кожен 21 день" in Ukrainian

#### Scenario: The page on a phone

- GIVEN a rule whose note is one long word
- WHEN the user opens the page on a phone
- THEN the page does not scroll sideways, and the values and the actions of the row stay inside it

#### Scenario: The way to the form

- GIVEN a user on the page "Recurring", with rules of every status or without any
- WHEN the user looks at the page
- THEN it has a button that opens the form for a new recurring transaction
- AND every row has a link "Edit" that opens the form with this rule

#### Scenario: The actions of a row

- GIVEN an active, a paused and a finished rule
- WHEN the user looks at their rows
- THEN the active one offers "Pause", the paused one "Resume", and the finished one neither
- AND each of them offers "Edit" and "Delete"
