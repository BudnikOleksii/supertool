# Transactions

## MODIFIED Requirements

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
