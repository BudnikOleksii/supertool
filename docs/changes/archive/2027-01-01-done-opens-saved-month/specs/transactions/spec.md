# Transactions

## ADDED Requirements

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

## MODIFIED Requirements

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
