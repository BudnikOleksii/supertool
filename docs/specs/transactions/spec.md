# Transactions

## Purpose

Adding, editing, finding and deleting the transactions of a signed-in user. It covers the list with its filters and search, the month navigator, the transaction form, deleting one transaction and deleting several at once, and the view by category.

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
- AND the form knows the month, whether "All months" is on, the page, type, category, text search and sort order of the list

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

### Requirement: After a delete the user stays in the same view of the list

After a delete the system SHALL show the list with the same month or all months, and with the same type, category, text search and sort order. It SHALL show the same page when that page still has rows in this view, and the last page of the view otherwise. When the rows cannot be counted, it SHALL show the first page.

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

#### Scenario: A delete in all months

- GIVEN page 2 of a filtered list of all months that holds one row
- WHEN the user deletes it, with its own button or as a selection
- THEN page 1 of all months is shown with the same filters
- AND turning "All months" off opens the month from before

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

### Requirement: The month navigator moves a list by a month or a year

On the lists of transactions, by date and by category, the system SHALL show the month of the list, unless the list shows all months, with four steps: to the previous and the next month, and to the same month of the previous and the next year. A step SHALL keep the filters and the sort order, also a change of them that is still loading, and SHALL open the first page. A step that would leave January 2000 to December of the next calendar year SHALL be disabled and SHALL stay reachable with the keyboard. The name of the month SHALL start with a capital letter, and nothing else in the label SHALL be changed.

#### Scenario: A step keeps the view

- GIVEN page 3 of March 2025, filtered by a type and a category and sorted by amount
- WHEN the user chooses "Previous month"
- THEN the first page of February 2025 is shown with the same filters and sort order

#### Scenario: A step over the end of a year

- GIVEN the list of December 2025
- WHEN the user chooses "Next month"
- THEN the list of January 2026 is shown

#### Scenario: A step of a year

- GIVEN the list of March 2025
- WHEN the user chooses "Next year"
- THEN the list of March 2026 is shown

#### Scenario: Two quick steps

- GIVEN the list of March 2024
- WHEN the user chooses "Previous month" twice before the first step has loaded
- THEN the list of January 2024 is shown

#### Scenario: The first and the last month

- GIVEN the current year is 2026
- WHEN the list of January 2000 or of December 2027 is shown
- THEN the steps to an earlier, or to a later, month and year are disabled

#### Scenario: The label in both languages

- GIVEN the list of December 2024
- WHEN it is shown in English and in Ukrainian
- THEN the label says "December 2024" and "Грудень 2024 р."

#### Scenario: A step while a filter still loads

- GIVEN the list of March 2025 with a filter that is still loading
- WHEN the user chooses "Previous month"
- THEN the list of February 2025 has the filter

### Requirement: The switch "All months" widens the list to every month

On the list of transactions by date the system SHALL show a switch "All months" ("Усі місяці" in Ukrainian) next to the month. It SHALL be off when the address does not ask for all months, so the menu opens the list on one month. While it is on, the list SHALL show the transactions of every month, also those dated before January 2000 or after December of the next calendar year, and SHALL NOT show the name of the month or its steps. A use of the switch SHALL open the first page and SHALL keep the type, the category, the search and the sort order, also a change of them or of the month that is still loading. The address SHALL hold the mode and the month that was shown before, also when the address had no month; turning the switch off SHALL open that month. The switch SHALL have its text as its accessible name, SHALL say whether it is on, SHALL work with the keyboard and SHALL keep the focus after it is used. On a phone 360 pixels wide nothing in the header of the list SHALL be cut off, and the page SHALL NOT scroll sideways. The view by category and the page of one category SHALL NOT have the switch.

#### Scenario: The list is opened from the menu

- GIVEN a list with "All months" on
- WHEN the user opens the list from the menu
- THEN one month is shown and the switch is off

#### Scenario: The switch is turned on

- GIVEN page 2 of a month with a type, a category, a search and a sort order
- WHEN the user turns "All months" on
- THEN the first page of the transactions of every month is shown with the same type, category, search and sort order
- AND the name of the month and the steps of the month and the year are not shown

#### Scenario: The switch is turned off

- GIVEN page 2 of all months, turned on from March 2024, with a search
- WHEN the user turns "All months" off
- THEN the first page of March 2024 is shown with the same search

#### Scenario: The address had no month

- GIVEN a list that was opened from an address without a month and shows March 2024
- WHEN the user turns "All months" on
- THEN the address holds the mode and March 2024

#### Scenario: The address is opened again

- GIVEN all months, turned on from March 2024, with a filter
- WHEN the page is reloaded, its address is opened as a link, or the language is changed
- THEN the same list is shown with "All months" on
- AND turning it off opens March 2024

#### Scenario: A change is still loading

- GIVEN a step of the month, a filter or a search that is still loading
- WHEN the user turns "All months" on
- THEN the list of all months has the new filter or search
- AND turning it off opens the month of the step

#### Scenario: A transaction outside the bounds of the month

- GIVEN imported transactions dated December 1999 and in the year after the next one
- WHEN the user turns "All months" on
- THEN both are shown and can be deleted

#### Scenario: The switch is used with the keyboard

- GIVEN a focus on the switch
- WHEN the user presses Space or Enter
- THEN the switch says that it is on and keeps the focus

#### Scenario: The header on a narrow phone

- GIVEN a phone 360 pixels wide, in English or in Ukrainian
- WHEN the list is shown with the switch off or on
- THEN nothing in the header is cut off and the page does not scroll sideways

### Requirement: The transaction form creates, copies and edits a transaction

The form SHALL ask for the type, a positive amount with at most two decimals, the currency, a category of the chosen type, the date and an optional note, and SHALL save nothing while a value is not valid. A new transaction SHALL start as an expense of today in the default currency of the user. A copy SHALL take every value of its source except the date, which SHALL be today. The edit form SHALL take every value of the transaction. While the form is being saved, every save button of it SHALL be disabled, and quick presses on the save buttons SHALL save it once. When the save fails, the form SHALL keep the typed values and show a message, or a link to sign-in when the session has ended. The message of the last request SHALL go away as soon as the user submits the form again, before the new request ends, also when that submit breaks a rule of a field and sends no request. When the new request fails as well, its message SHALL be shown, also when it is the same one.

#### Scenario: The values of a new transaction

- GIVEN a user whose default currency is USD
- WHEN the user opens the form of a new transaction
- THEN it is an expense in USD, dated today, without an amount and a category

#### Scenario: Values that are missing

- GIVEN the form of a new transaction
- WHEN the user saves it without an amount and a category
- THEN the form asks for a positive amount and for a category
- AND no transaction is created

#### Scenario: The type changes the categories

- GIVEN a new expense with a chosen category
- WHEN the user changes the type to income
- THEN the picker offers only categories of income and the chosen category is cleared

#### Scenario: A copy of a transaction

- GIVEN a transaction dated 3 February 2025
- WHEN the user duplicates it and saves the form
- THEN a new transaction with the same type, amount, currency, category and note and the date of today is created
- AND the source is unchanged

#### Scenario: An edit of a transaction

- GIVEN the edit form of a transaction, filled with its values
- WHEN the user changes the amount and saves
- THEN this transaction has the new amount

#### Scenario: The save fails

- GIVEN the edit form with a changed note
- WHEN the save answers that the transaction no longer exists, or that the session has ended
- THEN the form shows a message, or a link to sign-in, and keeps the changed note

#### Scenario: The category does not fit the type

- GIVEN a category whose type was changed elsewhere
- WHEN the user saves a transaction with it
- THEN nothing is saved and the form receives the reason

#### Scenario: The user saves again after an error

- GIVEN the transaction form with the message of a failed save
- WHEN the user saves again and the new request still runs
- THEN the form shows no message

#### Scenario: The next save breaks a rule of a field

- GIVEN the transaction form with the message of a failed save
- WHEN the user clears the amount and saves
- THEN the old message is gone and the form asks for a positive amount
- AND no request is sent

#### Scenario: The next save fails as well

- GIVEN the transaction form with a changed note and the message of a failed save
- WHEN the user saves again and the new request fails, with the same or another reason
- THEN the form shows only the message of the new failure
- AND it keeps the changed note

#### Scenario: Two quick presses

- GIVEN the form of a new transaction with right values
- WHEN the user presses "Add transaction" or "Save and add another" twice, or one right after the other
- THEN one transaction is created
- AND both buttons are disabled until the save ends

### Requirement: A new transaction can be saved and followed by the next one

The form of a new or a copied transaction SHALL offer "Save and add another" between the button that leaves the form ("Cancel", later "Done") and "Add transaction"; the form that edits a transaction SHALL NOT. After a save with this button the form SHALL stay open with the type, the currency and the date as they are, with an empty amount, category and note, without an error of a field, and with the focus on the amount. The button SHALL follow the rules of "Add transaction" for wrong values and for a save that fails; a failed save SHALL NOT undo the earlier ones. A form that is opened again or reloaded SHALL start as it does without such saves. No text of a button SHALL be cut off.

#### Scenario: The button is offered

- GIVEN the form of a new transaction, opened from the list, from the dashboard or by "Duplicate"
- WHEN the form is shown
- THEN "Save and add another" stands between "Cancel" and "Add transaction"
- AND the form of "Edit" does not have it

#### Scenario: The next transaction of the same day

- GIVEN the form of a new transaction with right values and the date of yesterday
- WHEN the user presses "Save and add another"
- THEN one transaction with these values is created, and the form stays open
- AND the type, the currency and the date are kept, the amount, the category and the note are empty, no field shows an error, and the focus is on the amount

#### Scenario: Several transactions with one date

- GIVEN a user who sets the date to yesterday once
- WHEN the user records three transactions without leaving the form
- THEN the list shows all three under yesterday

#### Scenario: A copy is saved and followed by the next one

- GIVEN a form opened by "Duplicate"
- WHEN the user presses "Save and add another"
- THEN the copy is created
- AND the amount, the category and the note of the copy are gone from the form

#### Scenario: A wrong value

- GIVEN the form of a new transaction without an amount and a category
- WHEN the user presses "Save and add another"
- THEN nothing is sent, the messages of the fields are shown, and the focus is on the amount

#### Scenario: A save for the next one fails

- GIVEN a form with one transaction already saved by "Save and add another", and the values of a second one
- WHEN the second save is refused, gets no answer, or finds that the session has ended
- THEN the form keeps every value and shows the same message as after "Add transaction"
- AND the first transaction stays saved

#### Scenario: The form is opened again

- GIVEN a save with "Save and add another" and a date of the past
- WHEN the user leaves the form and opens it again, or reloads it
- THEN the date is today
- AND a reloaded form of "Duplicate" is filled with the copy again

#### Scenario: The buttons on a narrow phone and on a desktop

- GIVEN the form of a new transaction in English or in Ukrainian
- WHEN it is shown on a screen 360, 768 or 1440 pixels wide, before a save and with "Done" after one
- THEN the text of every button is whole, and the page does not scroll sideways

### Requirement: The transaction form names the transaction saved last

After a save with "Save and add another" a message at the start of the form, above the type, SHALL name the amount with the currency, the category and the date with day, month and year of the saved transaction, in the formats of the list and in the language of the user. It SHALL name only the transaction saved last, and SHALL go away as soon as the user saves again, also when that save fails or a value is wrong. A screen reader SHALL announce it after every such save. The message and the amount SHALL both be visible after the save without scrolling by the user. The message and the form SHALL stay when the categories or the source of the copy cannot be read again after the save.

#### Scenario: The message after a save

- GIVEN the form of a new transaction of 250 UAH in the category Groceries, dated 30 December 2026
- WHEN the user presses "Save and add another"
- THEN the message "Saved: UAH 250.00, Groceries, Dec 30, 2026" stands above the type
- AND in Ukrainian the text, the amount and the date have the Ukrainian form

#### Scenario: The user saves again

- GIVEN the form with the message about a saved transaction
- WHEN the user saves again with either button or with Enter
- THEN the message is gone while the save runs, and stays away when the save fails or a value is wrong
- AND after the next successful "Save and add another" only the new transaction is named

#### Scenario: Two equal transactions in a row

- GIVEN the message about a saved transaction
- WHEN the user saves one with the same amount, category and date in the same way
- THEN a screen reader announces the message again

#### Scenario: The message on a small phone

- GIVEN a screen of 360 by 640 pixels, scrolled to the buttons of the form
- WHEN the user presses "Save and add another"
- THEN the message and the amount are both visible

#### Scenario: A long category name in the message

- GIVEN a category with the longest name, with or without spaces
- WHEN a transaction of it is saved with "Save and add another"
- THEN the name wraps inside the message, and the page does not scroll sideways

#### Scenario: The source of a copy or the categories cannot be read after the save

- GIVEN a form opened by "Duplicate"
- WHEN the copy is saved with "Save and add another" and the source or the categories cannot be read again at that moment
- THEN the form for the next transaction and the message stay

### Requirement: A transaction saved for the next one is in every view opened next

After a save with "Save and add another", every list, total and dashboard that the user opens next SHALL hold the saved transaction without a reload, also a page opened with the back button of the browser.

#### Scenario: The form is left after a save

- GIVEN a form opened from the list of a month, with a transaction of this month saved by "Save and add another"
- WHEN the user presses "Done"
- THEN the list shows the saved transaction without a reload

#### Scenario: Pages that were already open

- GIVEN a list, totals by category and a dashboard that the user saw before the save
- WHEN the user opens them again through the menu, or returns to the list with the back button
- THEN each holds the saved transaction without a reload

### Requirement: The amount of the transaction form accepts a comma as the decimal mark

The form of a new and of an edited transaction SHALL accept a comma or a point as the decimal mark of the amount, in every locale, and SHALL save the same amount for both. The request SHALL hold the amount as a string with a point. An amount with more than one mark, or with more than two digits after the mark, SHALL be refused with the message of an amount that is not valid. The form SHALL NOT take a mark for a separator of thousands.

#### Scenario: A comma as the decimal mark

- GIVEN the form of a new or an edited transaction, in English or in Ukrainian
- WHEN the user types the amount `12,5` or `12,50` and saves
- THEN the request holds the amount `"12.50"`, the same as for `12.5`

#### Scenario: A mark that could separate thousands

- GIVEN the form of a new or an edited transaction
- WHEN the user types `1,234.50`, `1.234,50`, `1,2,3` or `1,234` as the amount and saves
- THEN the form asks for a positive amount with up to two decimals
- AND no request is sent

### Requirement: The amount hint of the transaction form has the decimal mark of the language

The empty amount field of the form of a new and of an edited transaction SHALL show the hint `0,00` in Ukrainian and `0.00` in English. The hint SHALL NOT limit what the user types: both marks are accepted in every language.

#### Scenario: The hint in Ukrainian

- GIVEN the transaction form in Ukrainian
- WHEN the amount is empty
- THEN the field shows the hint `0,00`

#### Scenario: The hint in English

- GIVEN the transaction form in English
- WHEN the amount is empty
- THEN the field shows the hint `0.00`

### Requirement: After a save the user returns to the view of the list

After a transaction is created or copied with "Add transaction" or with Enter in a field, or is changed, the system SHALL show the list with the type, category, text search and sort order that it had when the form was opened. When the form was opened from a list with "All months" on, the list SHALL have "All months" on, and turning it off SHALL open the month that the list had before it was turned on. In every other case the list SHALL show the month of the date of the transaction. The system SHALL show the page that holds the transaction. When the filters or the search hide the transaction, or the list cannot be read, it SHALL show the first page of the same view. A reload of the form SHALL NOT change where a save leads.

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

#### Scenario: Enter in a field of a new transaction

- GIVEN the form of a new transaction with right values, with or without earlier saves with "Save and add another"
- WHEN the user presses Enter in the amount or in the note
- THEN the transaction is saved and the list is shown, not the form for the next transaction

### Requirement: A delete of one transaction without an answer can be tried again

When the delete of one transaction gets no answer, for example because the connection is lost, it SHALL count as failed: the page and its list SHALL stay, and the confirmation SHALL stay open with the general error message and SHALL enable its button again.

#### Scenario: The connection is lost during the delete of one transaction

- GIVEN the open confirmation of a transaction and a lost connection
- WHEN the user confirms
- THEN the dialog stays open and says "Something went wrong. Please try again."
- AND the list behind it still shows the same rows

#### Scenario: The connection is back after a failed delete of one transaction

- GIVEN the confirmation of a transaction with the message of a delete without an answer
- WHEN the connection is back and the user confirms again
- THEN the transaction is deleted and the list no longer shows it

### Requirement: Several transactions are deleted at once after a confirmation

On the lists of transactions, by date and inside one category, the user SHALL be able to select rows one by one, or all rows of the page, and delete them together. While at least one row is selected, a bar SHALL show their number and offer to select or deselect all, to clear the selection and to delete. The system SHALL ask for a confirmation that names the number of transactions, and SHALL delete nothing when the user cancels. The dialog SHALL NOT close while the delete runs. At most 100 transactions SHALL be deleted at once.

#### Scenario: Selecting rows

- GIVEN a list without a selection
- WHEN the user selects a row and then chooses "Select all"
- THEN every row of the page is selected, and "Deselect all" clears them again

#### Scenario: The user confirms

- GIVEN two selected rows
- WHEN the user chooses "Delete" in the bar and confirms
- THEN both transactions are deleted, the list no longer shows them and the bar is gone

#### Scenario: The user cancels

- GIVEN the open confirmation of a selection
- WHEN the user cancels
- THEN nothing is deleted and the rows stay selected

#### Scenario: Escape while the delete runs

- GIVEN a confirmed delete that has not been answered
- WHEN the user presses Escape
- THEN the dialog stays open and shows the result when it does not succeed

#### Scenario: More rows than the limit

- GIVEN 100 selected transactions
- WHEN one more is selected
- THEN it is not selected and the system names the limit

### Requirement: A bulk delete says what it could not delete

A transaction that no longer exists cannot be deleted. When only a part of the selection was deleted, the system SHALL close the dialog and show how many were deleted and how many were not. This message SHALL be visible also when the page has changed or the list has become empty through the delete, and SHALL go away when the user opens the confirmation again, clears the selection or changes the month, the switch "All months", a filter, the search or the sort order; a change of the page by hand SHALL leave it. When none was deleted, the dialog SHALL stay open and say so. In both cases nothing SHALL stay selected, because a second try cannot succeed. When the request itself fails or gets no answer, for example because the connection is lost, the page SHALL stay, the dialog SHALL stay open with a message, or with a link to sign-in when the session has ended, and the rows SHALL stay selected. A message in the dialog SHALL go away as soon as the user confirms again, before the new request ends; when the new request fails as well, its message SHALL be shown, also when it is the same as before. The message SHALL be gone when the dialog is opened again. When the dialog stays open after a bulk delete that failed, the focus SHALL be on its confirm button again, unless the user moved it in the meantime.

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
- WHEN the user opens another month, uses the switch "All months" or changes a filter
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

### Requirement: The list shows the transactions of one month

The list of transactions SHALL show the transactions of the chosen month, or of every month while "All months" is on, at most 50 on a page, with the amount and its currency, the type, the category with its parent and the note of each. Sorted by date, the rows SHALL stand in groups under their date; sorted by amount, they SHALL stand in one list. In that list every row SHALL show the date of its transaction while "All months" is on, with the day, the month and the year, in the same format as the dates above the groups and in the language of the user; in the list of one month the rows SHALL have no dates. Sorted by date, the rows SHALL NOT repeat the date of their group. On a phone 360 pixels wide the date of a row SHALL be fully visible and SHALL NOT cover the other parts of the row. A page after the last one SHALL lead to the last page of the same view. When the list cannot be read, the system SHALL say so and SHALL NOT show an empty month. While "All months" is on, this message SHALL NOT speak of a month.

#### Scenario: Sorted by date

- GIVEN a month with transactions on several dates
- WHEN the list is opened
- THEN the newest date comes first and every date stands above its transactions

#### Scenario: Sorted by amount

- GIVEN a month with transactions on several dates
- WHEN the user sorts by amount
- THEN the rows stand in one list without dates

#### Scenario: Sorted by amount in all months

- GIVEN a list of all months with a transaction of December 31, 2024 and one of December 31, 2023
- WHEN the user sorts by amount, in either direction
- THEN the rows stand in one list, and each shows its own date: "Dec 31, 2024" and "Dec 31, 2023"

#### Scenario: The date of a row in Ukrainian

- GIVEN a list of all months in Ukrainian, sorted by amount, with a transaction of December 31, 2024
- WHEN the list is shown
- THEN the row shows "31 груд. 2024 р."

#### Scenario: Sorted by date in all months

- GIVEN a list of all months with two transactions on one date
- WHEN the list is sorted by date
- THEN the date stands once above the two rows, and the rows do not repeat it

#### Scenario: The date of a row on a narrow phone

- GIVEN a phone 360 pixels wide and a list of all months, sorted by amount
- WHEN a row with a category and a note is shown
- THEN its date is fully visible and does not cover the amount, the type, the category, the note, the checkbox or the actions

#### Scenario: A page after the last one

- GIVEN a filtered month with 80 matching transactions
- WHEN page 5 of this view is opened
- THEN page 2 of the same view is shown

#### Scenario: The list cannot be read

- GIVEN an API that does not answer
- WHEN the list is opened
- THEN an error is shown, and not the text of an empty month

#### Scenario: A page after the last one of all months

- GIVEN a filtered list of all months with 80 matching transactions
- WHEN page 5 of this view is opened
- THEN page 2 of all months is shown with the same filters

#### Scenario: All months cannot be read

- GIVEN an API that does not answer
- WHEN the list of all months is opened
- THEN an error is shown that does not speak of a month

### Requirement: The list is filtered, searched and sorted through its address

The user SHALL be able to filter the list by type and by category, to search in the notes, and to sort by date or amount in both directions. The address SHALL hold every choice, so that a link and a reload show the same list. A change SHALL open the first page and SHALL keep the month, the switch "All months" and all other choices, also a choice that is still loading. A change of the type SHALL drop the category, and so SHALL a category that does not exist or belongs to the other type. "Clear filters" SHALL remove the type, the category and the search, and keep the month, the switch "All months" and the sort order. A step to another page SHALL keep every choice.

#### Scenario: A filter

- GIVEN page 3 of a month
- WHEN the user chooses a type
- THEN the first page of this month with only that type is shown

#### Scenario: A category that does not fit

- GIVEN an address with a category that does not exist, or that belongs to the other type
- WHEN the list is opened
- THEN the category leaves the address

#### Scenario: The month changes before the category has left the address

- GIVEN an address with a category that does not exist, which is just being removed
- WHEN the user opens the next month
- THEN the address has the new month and no category

#### Scenario: Two quick changes

- GIVEN a list whose last filter or search is still loading
- WHEN the user makes another change
- THEN the list has both changes

#### Scenario: The filters are cleared

- GIVEN a list with a type, a category and a search, sorted by amount
- WHEN the user chooses "Clear filters"
- THEN all transactions of the month are shown, sorted by amount

#### Scenario: A change in all months

- GIVEN a list with "All months" on
- WHEN the user changes the search, the type, the category or the sort order, clears the filters, or opens another page
- THEN "All months" stays on

### Requirement: The search field never loses typed text to its own update

The system SHALL send the search when the user pauses typing, without the spaces around it. While searches of the field still load, the arrival of one of them SHALL NOT change the text in the field. The field then no longer waits for that text or for any sent before its last sending; once it sends a search equal to the loaded one, it waits for none. A search that the field does not wait for counts as one from outside. A search that comes from outside, through a link, "back" or "forward", SHALL replace the text, unless the field holds the same text already, with or without spaces around it.

#### Scenario: The user types on

- GIVEN a search that was sent and still loads
- WHEN the user types more and the first search arrives
- THEN the field keeps the longer text and sends it after the pause

#### Scenario: The user returns to an earlier text

- GIVEN the searches "cof" and "coffee", both sent and still loading
- WHEN the user deletes back to "cof", and then "cof" and "coffee" arrive
- THEN the field shows "cof" and sends it after the pause

#### Scenario: A search from outside

- GIVEN a field with a search that has arrived
- WHEN the user goes back to the list without a search
- THEN the field is empty

#### Scenario: The same search from outside

- GIVEN a field with the text "rent " that was not sent yet
- WHEN a link with the search "rent" is opened
- THEN the field keeps "rent " with the space

### Requirement: An empty list says why it is empty

When no transaction can be shown, the system SHALL tell an empty month, filters without a match and a search without a match apart. For a search it SHALL offer to clear only the search, and for filters to clear all of them. When the list shows one month and a search, a type or a category matches nothing, the system SHALL also offer "Search in all months" ("Шукати в усіх місяцях" in Ukrainian) next to the clear. It SHALL open the first page with "All months" on and with the same search, type, category and sort order; turning "All months" off then SHALL open the month in which it was used. It SHALL work with the keyboard, and on a phone 360 pixels wide it and the clear SHALL be fully visible. An empty month without a search and a filter SHALL NOT offer it. While "All months" is on, the system SHALL NOT offer it, the texts SHALL NOT speak of a month or a period, and a clear SHALL keep "All months" on.

#### Scenario: An empty month

- GIVEN a month without transactions and no filter
- WHEN the list is opened
- THEN it says that the month has no transactions and offers nothing to clear
- AND it does not offer "Search in all months"

#### Scenario: Filters without a match

- GIVEN a month and a type or a category that matches nothing in it
- WHEN the list is opened
- THEN it says that nothing matches the filters
- AND its link "Clear filters" opens the whole month
- AND "Search in all months" stands next to it

#### Scenario: A search without a match

- GIVEN a month with a type, a sort order and a search that matches nothing
- WHEN the list is opened
- THEN it says that nothing matches the search
- AND its link "Clear search" opens the first page with the same type and sort order, without the search
- AND "Search in all months" stands next to it

#### Scenario: The search goes on in all months

- GIVEN March 2024 with a search that matches only the note of a transaction of January 2024
- WHEN the user chooses "Search in all months", with the mouse or with the keyboard
- THEN the transaction of January is shown, "All months" is on and the search field has the same text
- AND turning "All months" off opens March 2024

#### Scenario: The view is kept in all months

- GIVEN a month with a search, a type, a category and a sort order that matches nothing
- WHEN the user chooses "Search in all months"
- THEN the first page of all months is shown with the same search, type, category and sort order

#### Scenario: An empty result on a narrow phone

- GIVEN a phone 360 pixels wide and a month in which a search or a filter matches nothing
- WHEN the list is opened in English or in Ukrainian
- THEN the clear and "Search in all months" are fully visible and do not cover each other
- AND the page does not scroll sideways

#### Scenario: No transactions in all months

- GIVEN a user without transactions and a list with "All months" on
- WHEN the list is opened
- THEN it says that there are no transactions yet and offers nothing to clear
- AND it does not offer "Search in all months"

#### Scenario: Nothing matches in all months

- GIVEN a list of all months with a search or filters that match nothing
- WHEN the user chooses "Clear search" or "Clear filters" under the text
- THEN "All months" stays on and the address keeps the month from before

#### Scenario: Nothing more to search in all months

- GIVEN a list of all months with a search or filters that match nothing
- WHEN the list is opened
- THEN it offers the clear, and does not offer "Search in all months"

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

### Requirement: The transaction form leads back to the same place in the list

"Cancel" in the form that creates, copies or edits a transaction SHALL open the list with the month, page, type, category, text search and sort order that it had when the form was opened, and with "All months" on when it was on. Turning "All months" off then SHALL open the month that the list had before it was turned on. The same place SHALL be shown when the transaction to edit no longer exists. A reload of the form SHALL NOT change where "Cancel" leads. In the form of a new or a copied transaction "Cancel" SHALL be there until the first successful save with "Save and add another"; in the form that edits a transaction it SHALL be there always.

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

### Requirement: "Done" leads from the form to the transaction saved last

After the first successful save with "Save and add another" the button "Cancel" SHALL be called "Done", in the same place. It SHALL keep this name until the form is left or reloaded, also when a later save fails. "Done" SHALL open the list where "Add transaction" would have opened it for the transaction saved last with "Save and add another": with the type, category, text search and sort order that the list had when the form was opened, in the month of the date of this transaction, or in all months when the form was opened from there, on the page that holds the transaction. When the filters or the search hide the transaction, when it no longer exists, or when its page cannot be found out, "Done" SHALL open the first page of the same view. "Done" SHALL save nothing and ask nothing. When a save still runs, "Done" SHALL wait for its end and then lead to the transaction saved last. "Done" SHALL work with the keyboard, and a screen reader SHALL read its name.

#### Scenario: "Cancel" becomes "Done"

- GIVEN the form of a new transaction, opened from the list, from the dashboard or by "Duplicate"
- WHEN the first save with "Save and add another" succeeds
- THEN the button before "Save and add another" is called "Done" in English and "Готово" in Ukrainian, and there is no "Cancel"

#### Scenario: The first save fails

- GIVEN the form of a new transaction in which nothing was saved
- WHEN a save with "Save and add another" fails or a value is wrong
- THEN the button is still called "Cancel" and leads to the place from before the form

#### Scenario: A later save fails

- GIVEN the form after one successful save with "Save and add another"
- WHEN the next save fails, and the user presses "Done"
- THEN the button was still called "Done"
- AND the list shows the month of the transaction that was saved

#### Scenario: Two transactions of an earlier month

- GIVEN a form opened from a list filtered by type
- WHEN the user saves two transactions of an earlier month with "Save and add another" and presses "Done" once
- THEN the list of that month is shown with the same filter and holds both

#### Scenario: The transaction stands on the second page

- GIVEN a month in which the saved transaction stands on page 2
- WHEN the user presses "Done"
- THEN page 2 of this month is shown with the transaction

#### Scenario: Transactions of several months

- GIVEN a transaction of March 2024, and after it one of January 2024, both saved with "Save and add another"
- WHEN the user presses "Done"
- THEN the list of January 2024 is shown

#### Scenario: The transaction saved last cannot be found

- GIVEN a transaction saved last that the filters hide, that was deleted in the meantime, or whose page cannot be read
- WHEN the user presses "Done"
- THEN the first page of its month is shown with the same filters

#### Scenario: "Done" gets no answer

- GIVEN a form with a saved transaction
- WHEN the user presses "Done" and the request for the page gets no answer
- THEN the first page of its month is opened with the same filters

#### Scenario: "Done" in a form opened from the dashboard

- GIVEN a form opened from the dashboard
- WHEN the user saves a transaction of an earlier month with "Save and add another" and presses "Done"
- THEN the list of that month is shown without filters

#### Scenario: "Done" in a form opened from all months

- GIVEN a form opened from a list with "All months" on
- WHEN the user saves a transaction with "Save and add another" and presses "Done"
- THEN the list has "All months" on, and shows the page that holds the transaction

#### Scenario: Values for the next transaction are entered

- GIVEN the form after a save with "Save and add another", with new values entered
- WHEN the user presses "Done"
- THEN the list is shown without a question, and the new values are not saved

#### Scenario: "Done" while a save runs

- GIVEN a form with one transaction saved, and a save of a second one that still runs
- WHEN the user presses "Done"
- THEN the list opens after the save has ended, on the second transaction when it was saved and on the first one when it was not

#### Scenario: "Done" with the keyboard

- GIVEN the form after a save with "Save and add another"
- WHEN the user moves the focus to "Done" with Tab and presses Enter or Space
- THEN the list of the month of the saved transaction is shown

### Requirement: The view by category shows what every category adds up to

For the chosen month the system SHALL show every top-level category with its type, the number of its transactions and their total in the default currency of the user, subcategories included. A category with subcategories SHALL open to show the same for each of them; a category without subcategories SHALL offer nothing to open. Every category SHALL link to its transactions. The totals of the top-level categories SHALL end on the same vertical line on every screen width. The view SHALL tell a user without categories, a user without a default currency and a failed read apart.

#### Scenario: Totals of a month

- GIVEN an expense category with a subcategory, and an income category without one
- WHEN the view is opened
- THEN both show their type, number of transactions and total
- AND only the first one can be opened, and shows its subcategory with its own total

#### Scenario: The totals stand in a column

- GIVEN categories with and without subcategories, with names of different length
- WHEN the view is opened on a desktop or on a phone
- THEN the totals of all top-level categories end on the same vertical line

#### Scenario: No categories

- GIVEN a user without categories
- WHEN the view is opened
- THEN it says that there are no categories yet

#### Scenario: No default currency

- GIVEN a user without a default currency
- WHEN the view is opened
- THEN it asks to choose a default currency in the settings

#### Scenario: The totals cannot be read

- GIVEN an API that does not answer
- WHEN the view is opened
- THEN an error is shown

### Requirement: The view by category shows a total that is larger than one amount can be

One transaction holds at most 999,999,999,999.99, and the total of a category has no such limit. The view by category SHALL show a total above 999,999,999,999.99 exactly, to the last digit. On every screen width the total SHALL lie inside the row of its category and SHALL NOT cover the link to its transactions.

#### Scenario: The total of a category with subcategories

- GIVEN a signed-in user with a default currency and an expense of 999999999999.99 in each of two subcategories of one category
- WHEN the client reads the totals by category of the month
- THEN the response status is 200
- AND the category has the total `1999999999999.98` and each subcategory `999999999999.99`

#### Scenario: The user reads the total

- GIVEN the same transactions
- WHEN the user opens the view by category on a phone or on a desktop
- THEN the category shows UAH 1,999,999,999,999.98
- AND the total ends before the link to the transactions of the category
- AND each subcategory of the open category shows UAH 999,999,999,999.99, inside its row

### Requirement: The view by category says what is left of a monthly limit

When the view by category shows the current month, the row of a main expense category with a monthly limit in the default currency SHALL say in words how much is left of the limit, or by how much the total of the row exceeds it, and SHALL name the limit. A total equal to the limit SHALL NOT count as exceeded. When the limit has another currency than the default one, the row SHALL say in which currency the limit is set and SHALL compare nothing. In every other month, and for income, subcategories and categories without a limit, the view SHALL say nothing about a limit. The text SHALL be available to a screen reader together with the name of the category. After a change of a limit, a transaction or the default currency the view SHALL show the new result when it is opened next, without a reload.

#### Scenario: Something is left

- GIVEN a main expense category with a limit of 5,000.00 UAH, the default currency UAH and expenses of 3,800.00 UAH in the current month
- WHEN the user opens the view by category of this month
- THEN the row says "UAH 1,200.00 left of UAH 5,000.00"

#### Scenario: The limit is exceeded

- GIVEN the same category with expenses of 5,300.00 UAH in the current month
- WHEN the user opens the view by category of this month
- THEN the row says "UAH 300.00 over the limit of UAH 5,000.00"

#### Scenario: The limit has another currency

- GIVEN a category with a limit in UAH and the default currency USD
- WHEN the user opens the view by category of the current month
- THEN the row says "Limit set in UAH" and compares nothing
- AND after the user has returned to UAH as the default currency, the comparison is back

#### Scenario: Another month

- GIVEN a category with a limit
- WHEN the user goes from the current month to the previous one
- THEN the row says nothing about a limit

#### Scenario: Rows without a limit

- GIVEN an income category, a subcategory and a main expense category without a limit
- WHEN the user opens the view by category of the current month
- THEN none of their rows says anything about a limit

#### Scenario: A change is shown without a reload

- GIVEN the view by category of the current month was opened
- WHEN the user changes the limit, a transaction of the category or the default currency and opens the view again from the menu
- THEN the row shows the new result

#### Scenario: A screen reader

- GIVEN a category with subcategories and a limit
- WHEN a screen reader reads the button that opens the category in the current month
- THEN it reads the name of the category and the text about the limit

#### Scenario: The largest amounts on a narrow phone

- GIVEN a screen 360 pixels wide, a category with the total 1,999,999,999,999.98 UAH and the limit 999,999,999,999.99 UAH, and other categories with and without a limit
- WHEN the user opens the view by category of the current month in English or in Ukrainian
- THEN each text about a limit lies inside its row and does not cover the link to the transactions
- AND the page does not scroll sideways
- AND the totals of the top-level categories end on the same vertical line

### Requirement: The API compares the totals by category with the monthly limits of the current month

The answer with the totals by category SHALL hold for every category either `null` or its monthly limit: the amount, the currency, and the amount that is left or over. All amounts SHALL be exact strings. The limit SHALL be in the answer only when the requested range is the whole current month in the time zone of the API; otherwise, and for a category without a limit, the answer SHALL hold `null`. The API SHALL compare the limit with the total of the same answer: the transactions of the category and its subcategories in the default currency, also those dated later in the month. Expenses in other currencies and recurring transactions that are not created yet SHALL NOT count. A limit in another currency than the default one SHALL have no comparison. An answer that was calculated before the turn of a month SHALL NOT be used after it when it would show a comparison for the month that has ended or none for the month that has begun.

#### Scenario: The total is exactly the limit

- GIVEN a category with a limit of 0.30 and expenses of 0.10 and 0.20 in the current month
- WHEN a client reads the totals by category of this month
- THEN the category has `0.00` left and is not over the limit

#### Scenario: A month without a transaction

- GIVEN a category with a limit of 5000.00 and no transaction in the current month
- WHEN a client reads the totals by category of this month
- THEN the category has `5000.00` left

#### Scenario: The largest limit is exceeded

- GIVEN a category with the limit 999999999999.99 and the total 1999999999999.98 in the current month
- WHEN a client reads the totals by category of this month
- THEN the category is `999999999999.99` over the limit

#### Scenario: What counts

- GIVEN a category with a limit, an expense in the default currency in a subcategory, another one dated on the last day of the month, an expense in another currency, and a recurring transaction with a next date later in the month
- WHEN a client reads the totals by category of the current month
- THEN the limit is compared with the sum of the first two

#### Scenario: A limit in another currency

- GIVEN a category with a limit in UAH and a user with the default currency USD
- WHEN a client reads the totals by category of the current month
- THEN the category has the amount and the currency of its limit, and no comparison

#### Scenario: Another range

- GIVEN a category with a limit
- WHEN a client reads the totals by category of a past month, of a future month, of a part of the current month, or of a range longer than it
- THEN the category has `null` for the limit

#### Scenario: The month follows the time zone of the API

- GIVEN an API with the time zone Europe/Kyiv at 22:30 UTC on 31 January
- WHEN a client reads the totals by category of January and of February
- THEN only February has the limit and the comparison

#### Scenario: A change before the next read

- GIVEN a client that has read the totals by category of the current month
- WHEN a limit, a transaction or the default currency is changed and the totals are read again
- THEN the answer holds the new result

#### Scenario: A new month begins

- GIVEN a client that has read the totals by category of the current and of the next month one minute before the next month begins
- WHEN it reads both again one minute after the turn of the month
- THEN the month that has ended has `null` for the limit
- AND the month that has begun has the limit and the comparison

### Requirement: A category shows its transactions of the month

The page of one category SHALL show its transactions of the chosen month, the newest first, at most 50 on a page. A page after the last one SHALL lead to the last page. It SHALL tell a month without transactions and a failed read apart.

#### Scenario: From the total to its transactions

- GIVEN the view by category of a month
- WHEN the user opens a category
- THEN its transactions of this month are shown, and a link leads back to the view

#### Scenario: A page after the last one

- GIVEN a category with two pages in a month
- WHEN page 9 is opened
- THEN page 2 is shown

#### Scenario: Nothing to show

- GIVEN a category without transactions in the month, or an API that does not answer
- WHEN its page is opened
- THEN it says that the month has no transactions, or shows an error

### Requirement: A null note is rejected

The system SHALL reject a `POST /api/v1/transactions` or `PATCH /api/v1/transactions/:id` request whose `note` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL write nothing.

#### Scenario: A new transaction with a null note

- GIVEN a signed-in user with an expense category and no transactions
- WHEN the user sends `POST /api/v1/transactions` with valid values and `note: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `note`
- AND no transaction is created

#### Scenario: A changed transaction with a null note

- GIVEN a transaction with the note "Lunch"
- WHEN the user sends `PATCH /api/v1/transactions/:id` with another amount and `note: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `note`
- AND the amount and the note of the transaction are unchanged

### Requirement: A transaction request without a note stores an empty note

The system SHALL store an empty note when a request that creates or changes a transaction does not contain `note`.

#### Scenario: A new transaction without a note

- GIVEN a signed-in user with an expense category
- WHEN the user sends `POST /api/v1/transactions` with valid values and without `note`
- THEN the response is 201 with `note: ""`

#### Scenario: A changed transaction without a note

- GIVEN a transaction with the note "Lunch"
- WHEN the user sends `PATCH /api/v1/transactions/:id` with valid values and without `note`
- THEN the response is 200 with `note: ""`

### Requirement: The API names the transaction field that holds no calendar date

The system SHALL reject a request to create, change, list or export transactions whose date is not a calendar date with status 400, the code `VALIDATION_ERROR` and a validation message that names the field and says that it must be a calendar date.

#### Scenario: A new transaction with a date that does not exist

- GIVEN a signed-in user
- WHEN the client sends `POST /api/v1/transactions` with `date` `0000-01-01` and otherwise well-formed fields
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its only validation message is `date must be a calendar date`

#### Scenario: A list from a date that does not exist

- GIVEN a signed-in user
- WHEN the client sends `GET /api/v1/transactions?dateFrom=2025-02-30&dateTo=2025-03-10`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND its only validation message is `dateFrom must be a calendar date`

### Requirement: A transaction request with the character U+0000 is rejected

The system SHALL reject a request to the transaction endpoints with status 400, the code `VALIDATION_ERROR` and a validation message that names the field, when a string field of the JSON body, an element of a list in it, a query parameter of the endpoint or the `:id` holds the character U+0000. Such a request SHALL store, change and delete nothing. Other control characters and line breaks SHALL NOT be a reason to reject a note. The content of an imported file is not covered.

#### Scenario: A note or a category id with U+0000

- GIVEN a signed-in user with an expense category and a stored transaction
- WHEN the user creates or changes a transaction with U+0000 in `note` or in `categoryId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the field
- AND no transaction is created and the stored one is unchanged

#### Scenario: A bulk delete with U+0000 in one id

- GIVEN a signed-in user with a stored transaction
- WHEN the user sends `POST /api/v1/transactions/bulk-delete` with the id of that transaction and an id that holds U+0000
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `idList`
- AND the stored transaction is not deleted

#### Scenario: A query parameter with U+0000

- GIVEN a signed-in user
- WHEN the client lists transactions with `%00` in `search` or `categoryId`, or exports them with `%00` in `search` or `categoryId`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names the parameter

#### Scenario: A transaction id with U+0000

- GIVEN a signed-in user with a stored transaction
- WHEN the client sends `GET`, `PATCH` or `DELETE /api/v1/transactions/a%00b`
- THEN the response is 400 with the error code `VALIDATION_ERROR` and a message that names `id`
- AND the stored transaction is unchanged

#### Scenario: A note with other control characters

- GIVEN a signed-in user with an expense category
- WHEN the user creates a transaction whose note holds a tab, line breaks, U+0001 and U+007F
- THEN the response is 201 and the note is stored unchanged

#### Scenario: An unknown transaction id without U+0000

- GIVEN a signed-in user
- WHEN the client reads, changes or deletes a transaction with an unknown id that does not hold U+0000
- THEN the response is 404 with the error code `NOT_FOUND`

#### Scenario: A search without U+0000

- GIVEN a signed-in user with a transaction whose note is "Lunch"
- WHEN the client lists transactions with `search=Lunch`
- THEN the response is 200 and holds that transaction

### Requirement: The API contract documents the validation answer of a single transaction

The OpenAPI document of the API SHALL list the status 400 with the error body of the API, `ErrorResponseDto`, for reading and for deleting a transaction by its id.

#### Scenario: The validation answer of a single transaction is in the contract

- GIVEN the OpenAPI document built from the API
- WHEN the responses of `GET` and `DELETE /api/v1/transactions/{id}` are read
- THEN each lists 400, and its JSON body refers to `ErrorResponseDto`

### Requirement: The currency field of the transaction form opens from the keyboard

ArrowDown, Enter and Space on the closed currency field of the transaction form SHALL open its list and highlight the chosen currency, or the first one when none is chosen. A click SHALL open the list without a highlight. The field SHALL say whether its list is open.

#### Scenario: The chosen currency is highlighted

- GIVEN the form of a new transaction in USD
- WHEN the user presses ArrowDown on the currency field
- THEN the list is open and USD is highlighted
- AND the field says that its list is open

### Requirement: The placeholders of the transaction lists respect reduced motion

While the rows of the transaction list, of the view by category or of one category load, their placeholders SHALL NOT move for a user whose device asks for reduced motion, and SHALL still be visible. For every other user the placeholders SHALL pulse.

#### Scenario: The device asks for reduced motion

- GIVEN a device that asks for reduced motion
- WHEN one of these views shows the placeholders of its rows
- THEN the placeholders are visible at full opacity and are not animated

#### Scenario: The device does not ask for reduced motion

- GIVEN a device without that setting
- WHEN one of these views shows the placeholders of its rows
- THEN the placeholders pulse

### Requirement: A save of the transaction form without an answer can be tried again

When the save of a new or of an edited transaction gets no answer, for example because the connection is lost, the page SHALL stay, and the form SHALL keep the typed values, show the general error message and enable its button again.

#### Scenario: The connection is lost while a new transaction is saved

- GIVEN the form of a new transaction with an amount, a category and a note, and a lost connection
- WHEN the user saves
- THEN the form shows "Something went wrong. Please try again." and keeps the typed values
- AND its button is enabled

#### Scenario: The connection is lost while an edited transaction is saved

- GIVEN the edit form of a transaction with a changed note, and a lost connection
- WHEN the user saves
- THEN the form shows the same message and keeps the changed note
- AND its button is enabled

#### Scenario: The connection is back

- GIVEN the form of a new or an edited transaction with the message of a save without an answer
- WHEN the connection is back and the user saves again
- THEN the transaction is saved with the typed values and the list is shown

### Requirement: A failed save leads to the first wrong field of the transaction form

When the user saves the form of a new, a copied or an edited transaction with one or more wrong values, the system SHALL send nothing and SHALL move the focus to the first wrong field in the order of the screen: amount, currency, category, date. The list of the currency or of the category SHALL stay closed when its field gets the focus. An error that the server returns after the save SHALL move the focus to no field.

#### Scenario: Several values are wrong

- GIVEN the transaction form without a category and with a date outside the bounds
- WHEN the user saves it
- THEN the focus is on the category
- AND no request is sent

#### Scenario: Every value is wrong

- GIVEN the transaction form with a wrong amount, no currency, no category and a wrong date
- WHEN the user saves it
- THEN the focus is on the amount

#### Scenario: Only the category is missing

- GIVEN the transaction form with every value except the category
- WHEN the user saves it, with the mouse or with the keyboard alone
- THEN the focus is on the category field and its list is closed

#### Scenario: Only the currency is missing

- GIVEN the transaction form with every value except the currency
- WHEN the user saves it
- THEN the focus is on the currency field and its list is closed

#### Scenario: The server refuses the save

- GIVEN the transaction form with valid values
- WHEN the save answers with an error
- THEN the form shows a general message
- AND no field is reported as invalid and the focus moves to no field

### Requirement: A wrong field of the transaction form says why it is wrong

While a message is shown under the amount, the currency, the category or the date of the transaction form, the system SHALL report this field to assistive technology as invalid, with the message as its description. When the message goes away, the field SHALL NOT be reported as invalid and SHALL have no description from it. A message SHALL be announced as soon as it appears. Leaving the currency or the category without a choice SHALL NOT show a message.

#### Scenario: A message is shown

- GIVEN the transaction form with a wrong amount, no currency, no category and a wrong date
- WHEN the user saves it
- THEN each of the four fields is reported as invalid and is described by its own message

#### Scenario: The value is corrected

- GIVEN the transaction form with a message under a field after a failed save
- WHEN the user corrects the value of this field
- THEN the message is gone, and the field is not invalid and has no description

#### Scenario: The user leaves a field without a choice

- GIVEN the form of a new transaction that was not saved yet
- WHEN the user leaves the currency or the category without a choice
- THEN no message appears under it

### Requirement: The currency and the category of the transaction form say their name and their value

The accessible name of the currency field and of the category field of the transaction form SHALL hold the name of the field and the text that the field shows: the chosen value, or the placeholder without a choice. The list of the main categories SHALL keep the name of the field without the value.

#### Scenario: A value is chosen

- GIVEN the transaction form with the currency EUR and the category "Taxi"
- WHEN a screen reader reads the two fields
- THEN their names are "Currency, EUR" and "Category, " with the text shown for "Taxi"

#### Scenario: Nothing is chosen

- GIVEN the transaction form without a currency and a category
- WHEN a screen reader reads the two fields
- THEN their names are "Currency, Select a currency" and "Category, Select a category"

#### Scenario: The form in Ukrainian

- GIVEN the transaction form in Ukrainian with the currency EUR
- WHEN a screen reader reads the currency field
- THEN its name is "Валюта, EUR"

### Requirement: The focus is on the confirm button after a failed delete of one transaction

When the delete of one transaction fails or gets no answer, and the confirm button lost the keyboard focus because of the request, the system SHALL put the focus back on the confirm button of the open dialog. A focus that the user moved to another element while the delete ran SHALL stay there.

#### Scenario: The focus after a failed delete of one transaction

- GIVEN the open confirmation of a transaction
- WHEN the user confirms with the button and the delete fails or gets no answer
- THEN the dialog stays open with a message
- AND the focus is on the confirm button

#### Scenario: The user moved the focus during the delete of one transaction

- GIVEN a confirmed delete of one transaction that still runs
- WHEN the user moves the focus to another element and the delete fails
- THEN the focus stays on that element

### Requirement: The first click on the save button of the transaction form counts

One mouse click on a save button of the form of a new, a copied or an edited transaction SHALL submit the form exactly once, also when the amount or the date still has the focus and its value is wrong or was just corrected. "Save and add another" is a save button too. One mouse click on "Cancel" or "Done" SHALL open the list, also when the amount is empty and has the focus. While the mouse button is down on a save button, on "Cancel" or on "Done", no message of a field SHALL appear or go away, and the focus SHALL stay in the field. When the user leaves the amount or the date with a wrong value in another way, its message SHALL appear without a save.

#### Scenario: One click with a wrong value in the field that has the focus

- GIVEN the form of a new or an edited transaction with a wrong amount or a wrong date, and the focus still in this field
- WHEN the user clicks the save button once
- THEN the form is submitted once, and no request is sent
- AND every wrong field has its message, and the focus is on the first wrong field

#### Scenario: One click with right values

- GIVEN the form of a new or an edited transaction with right values, and the focus still in the amount
- WHEN the user clicks the save button once
- THEN the transaction is saved once

#### Scenario: One click after a correction

- GIVEN the form of a new or an edited transaction with a message under the amount, because the user left it with a wrong value
- WHEN the user corrects the amount and clicks the save button once, with the focus still in the field
- THEN the transaction is saved once

#### Scenario: The mouse button is released outside the save button

- GIVEN the form of a new transaction with a wrong amount, and the focus still in this field
- WHEN the user presses the mouse on the save button and releases it outside the button
- THEN the form is not submitted, and no message appears

#### Scenario: The user leaves a wrong field without a save

- GIVEN the form of a new transaction that was not saved yet, with a wrong amount or a wrong date
- WHEN the user leaves this field for another one
- THEN its message appears

#### Scenario: One click on "Save and add another"

- GIVEN the form of a new transaction with the focus still in the amount or the date, and its value wrong or just corrected
- WHEN the user clicks "Save and add another" once
- THEN a corrected value is saved once
- AND a wrong value sends no request, every wrong field has its message, and the focus is on the first wrong field

#### Scenario: One click on "Done" after a save for the next transaction

- GIVEN the form after a save with "Save and add another", with the focus in the empty amount
- WHEN the user clicks "Done" once
- THEN the list is shown, and no message of a field appears before it
