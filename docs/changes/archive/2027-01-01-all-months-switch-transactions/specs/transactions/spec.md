# Transactions

## ADDED Requirements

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

## MODIFIED Requirements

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

The list of transactions SHALL show the transactions of the chosen month, or of every month while "All months" is on, at most 50 on a page, with the amount and its currency, the type, the category with its parent and the note of each. Sorted by date, the rows SHALL stand in groups under their date; sorted by amount, they SHALL stand in one list. A page after the last one SHALL lead to the last page of the same view. When the list cannot be read, the system SHALL say so and SHALL NOT show an empty month. While "All months" is on, this message SHALL NOT speak of a month.

#### Scenario: Sorted by date

- GIVEN a month with transactions on several dates
- WHEN the list is opened
- THEN the newest date comes first and every date stands above its transactions

#### Scenario: Sorted by amount

- GIVEN a month with transactions on several dates
- WHEN the user sorts by amount
- THEN the rows stand in one list without dates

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

### Requirement: An empty list says why it is empty

When no transaction can be shown, the system SHALL tell an empty month, filters without a match and a search without a match apart. For a search it SHALL offer to clear only the search, and for filters to clear all of them. While "All months" is on, the texts SHALL NOT speak of a month or a period, and a clear SHALL keep "All months" on.

#### Scenario: An empty month

- GIVEN a month without transactions and no filter
- WHEN the list is opened
- THEN it says that the month has no transactions and offers nothing to clear

#### Scenario: Filters without a match

- GIVEN a type or a category that matches nothing
- WHEN the list is opened
- THEN it says that nothing matches the filters
- AND its link opens the whole month

#### Scenario: A search without a match

- GIVEN a list with a type, a sort order and a search that matches nothing
- WHEN the list is opened
- THEN it says that nothing matches the search
- AND its link opens the first page with the same type and sort order, without the search

#### Scenario: No transactions in all months

- GIVEN a user without transactions and a list with "All months" on
- WHEN the list is opened
- THEN it says that there are no transactions yet and offers nothing to clear

#### Scenario: Nothing matches in all months

- GIVEN a list of all months with a search or filters that match nothing
- WHEN the user chooses "Clear search" or "Clear filters" under the text
- THEN "All months" stays on and the address keeps the month from before

### Requirement: The transaction form leads back to the same place in the list

"Cancel" in the form that creates, copies or edits a transaction SHALL open the list with the month, page, type, category, text search and sort order that it had when the form was opened. When it was opened from all months, "Cancel" SHALL open the first page of the month from before the switch was turned on, with the same type, category, text search and sort order. The same place SHALL be shown when the transaction to edit no longer exists.

#### Scenario: The form is cancelled

- GIVEN page 2 of a filtered month
- WHEN the user opens the form from "Add transaction", "Duplicate" or "Edit" and cancels it
- THEN page 2 of the same filtered month is shown

#### Scenario: The transaction is gone

- GIVEN a filtered month with a row that was deleted elsewhere
- WHEN the user chooses "Edit" on this row
- THEN the same filtered month is shown

#### Scenario: The form is cancelled after all months

- GIVEN page 2 of all months, turned on from March 2024, with a filter
- WHEN the user opens the form from "Add transaction", "Duplicate" or "Edit" and cancels it
- THEN the first page of March 2024 is shown with the same filter
