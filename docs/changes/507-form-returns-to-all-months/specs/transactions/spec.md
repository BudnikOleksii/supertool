# Transactions

## MODIFIED Requirements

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
- AND the form knows the month, whether "All months" is on, the page, type, category, text search and sort order of the list

### Requirement: After a save the user returns to the view of the list

After a transaction is created, copied or changed, the system SHALL show the list with the type, category, text search and sort order that it had when the form was opened. When the form was opened from a list with "All months" on, the list SHALL have "All months" on, and turning it off SHALL open the month that the list had before it was turned on. In every other case the list SHALL show the month of the date of the transaction. The system SHALL show the page that holds the transaction. When the filters or the search hide the transaction, or the list cannot be read, it SHALL show the first page of the same view. A reload of the form SHALL NOT change where a save leads.

#### Scenario: The view is kept

- GIVEN a list of one month filtered by type and sorted by amount
- WHEN the user adds or edits a transaction from it
- THEN the list of the month of the transaction is shown with the same filter and sort order

#### Scenario: The form is opened from the dashboard

- GIVEN the dashboard
- WHEN the user adds a transaction from it
- THEN the list of the month of the transaction is shown with "All months" off

#### Scenario: Many transactions on one date

- GIVEN a list with more than one page of transactions that share a date
- WHEN the user edits the one on page 2 without a change of its date
- THEN page 2 is shown with this transaction

#### Scenario: The filters hide the transaction

- GIVEN a list filtered by a category, of one month or of all months
- WHEN the user moves a transaction to another category
- THEN the first page of the same filtered list is shown

#### Scenario: The list cannot be read after the save

- GIVEN an API that saves the transaction and then fails to answer
- WHEN the user saves the form
- THEN the first page of the same view is shown

#### Scenario: A save from all months

- GIVEN all months, turned on from March 2024, with a search, a filter and a sort order
- WHEN the user saves a transaction of January 2024 through "Add transaction", "Duplicate" or "Edit"
- THEN the list has "All months" on and the same search, filter and sort order
- AND turning it off opens March 2024

#### Scenario: A later page of all months

- GIVEN a transaction on page 2 of all months, sorted by date or by amount
- WHEN the user edits its note
- THEN page 2 of all months is shown with this transaction

#### Scenario: The form is reloaded before the save

- GIVEN a form that was opened from all months
- WHEN the user reloads it and saves
- THEN the list has "All months" on

#### Scenario: A transaction outside the bounds of the month

- GIVEN all months with an imported transaction dated December 1999
- WHEN the user edits it and saves without a change of its date
- THEN the form shows "Enter a date from January 2000 to December of next year." under the date and saves nothing
- AND after the date is corrected, a save opens the list with "All months" on

### Requirement: The transaction form leads back to the same place in the list

"Cancel" in the form that creates, copies or edits a transaction SHALL open the list with the month, page, type, category, text search and sort order that it had when the form was opened, and with "All months" on when it was on. Turning "All months" off then SHALL open the month that the list had before it was turned on. The same place SHALL be shown when the transaction to edit no longer exists. A reload of the form SHALL NOT change where "Cancel" leads.

#### Scenario: The form is cancelled

- GIVEN page 2 of a filtered month
- WHEN the user opens the form from "Add transaction", "Duplicate" or "Edit" and cancels it
- THEN page 2 of the same filtered month is shown

#### Scenario: The transaction is gone

- GIVEN a filtered list, of one month or of all months, with a row that was deleted elsewhere
- WHEN the user chooses "Edit" on this row
- THEN the same place in the list is shown

#### Scenario: The form is cancelled after all months

- GIVEN page 2 of all months, turned on from March 2024, with a filter
- WHEN the user opens the form from "Add transaction", "Duplicate" or "Edit", reloads it and cancels it
- THEN page 2 of all months is shown with the same filter
- AND turning "All months" off opens March 2024
