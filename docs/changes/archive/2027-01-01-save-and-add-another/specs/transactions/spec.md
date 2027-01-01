# Transactions

## ADDED Requirements

### Requirement: A new transaction can be saved and followed by the next one

The form of a new or a copied transaction SHALL offer "Save and add another" between "Cancel" and "Add transaction"; the form that edits a transaction SHALL NOT. After a save with this button the form SHALL stay open with the type, the currency and the date as they are, with an empty amount, category and note, without an error of a field, and with the focus on the amount. The button SHALL follow the rules of "Add transaction" for wrong values and for a save that fails; a failed save SHALL NOT undo the earlier ones. A form that is opened again or reloaded SHALL start as it does without such saves. No text of a button SHALL be cut off.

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
- WHEN it is shown on a screen 360, 768 or 1440 pixels wide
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

#### Scenario: The form is cancelled after a save

- GIVEN a form opened from the list of a month, with a transaction of this month saved by "Save and add another"
- WHEN the user presses "Cancel"
- THEN the list shows the saved transaction without a reload

#### Scenario: Pages that were already open

- GIVEN a list, totals by category and a dashboard that the user saw before the save
- WHEN the user opens them again through the menu, or returns to the list with the back button
- THEN each holds the saved transaction without a reload

## MODIFIED Requirements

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

### Requirement: The first click on the save button of the transaction form counts

One mouse click on a save button of the form of a new, a copied or an edited transaction SHALL submit the form exactly once, also when the amount or the date still has the focus and its value is wrong or was just corrected. "Save and add another" is a save button too. One mouse click on "Cancel" SHALL open the list, also when the amount is empty and has the focus. While the mouse button is down on a save button or on "Cancel", no message of a field SHALL appear or go away, and the focus SHALL stay in the field. When the user leaves the amount or the date with a wrong value in another way, its message SHALL appear without a save.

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

#### Scenario: One click on "Cancel" after a save for the next transaction

- GIVEN the form after a save with "Save and add another", with the focus in the empty amount
- WHEN the user clicks "Cancel" once
- THEN the list is shown
