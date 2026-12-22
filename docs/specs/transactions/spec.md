# Transactions

## Purpose

Adding, editing, finding and deleting the transactions of a signed-in user. The baseline of deleting one transaction is complete; the baseline of the rest of the area is added by the ARCH-08 slice migrations.

## Requirements

### Requirement: Every row of the list offers its actions

On the list of transactions, every row SHALL offer three actions without a hover: duplicate, which opens the form of a new transaction filled from this one, edit, which opens the form of this transaction, and delete.

#### Scenario: The actions of a row

- GIVEN a list of transactions, sorted by date or by amount
- WHEN the list is shown
- THEN every row has its own actions

#### Scenario: Duplicate and edit

- GIVEN a row of the list
- WHEN the user chooses "Duplicate" or "Edit"
- THEN the form of a new transaction that copies this one, or the edit form of this one, is opened

### Requirement: A transaction is deleted only after a confirmation

Before it deletes a transaction, the system SHALL ask for a confirmation in a dialog that names the amount and the date of the transaction. The system SHALL delete nothing when the user cancels. When the delete fails, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended; the message SHALL be gone when the dialog is opened again.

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

### Requirement: After a delete the user stays in the same view of the list

After a delete the system SHALL show the list with the same month, type, category, text search and sort order. It SHALL show the same page when that page still has rows in this view, and the last page of the view otherwise. When the rows cannot be counted, it SHALL show the first page.

#### Scenario: The page still has rows

- GIVEN page 3 of a filtered list that has 150 rows left after the delete
- WHEN the user deletes a row of the page
- THEN page 3 of the same view is shown

#### Scenario: The last row of the last page

- GIVEN page 3 of a filtered list that has 100 rows left after the delete, in a month with more rows
- WHEN the user deletes a row of the page
- THEN page 2 of the same view is shown

#### Scenario: Nothing is left in the view

- GIVEN a view with one row
- WHEN the user deletes it
- THEN the first page of the same view is shown

#### Scenario: The rows cannot be counted

- GIVEN an API that deletes the transaction and then fails to answer
- WHEN the user confirms the delete
- THEN the first page of the same view is shown

### Requirement: The transaction form accepts only dates that a list can show

The form that creates or edits a transaction SHALL accept a date only from 1 January 2000 to 31 December of the next calendar year, the bounds of the month navigator. For a calendar date outside these bounds the system SHALL show a message under the date field that names them, SHALL save nothing and SHALL keep the typed values. The import of a file SHALL NOT apply these bounds.

#### Scenario: A new transaction with a date outside the bounds

- GIVEN the current year is 2026
- WHEN the user adds a transaction dated 2205-03-25
- THEN the form shows "Enter a date from January 2000 to December of next year."
- AND no transaction is created

#### Scenario: An edited transaction with a date outside the bounds

- GIVEN a user who edits a transaction
- WHEN the user changes its date to 1999-12-31 and saves
- THEN the form shows the same message and keeps the typed values
- AND the transaction is unchanged

#### Scenario: A date on the bounds

- GIVEN the current year is 2026
- WHEN the user enters the date 2000-01-01 or 2027-12-31
- THEN the date is accepted

#### Scenario: A value that is not a calendar date

- GIVEN the form of a transaction
- WHEN the date is empty or not a calendar date
- THEN the form shows only "Enter a valid date."
