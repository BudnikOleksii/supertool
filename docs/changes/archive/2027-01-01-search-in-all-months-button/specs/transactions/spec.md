# Transactions

## MODIFIED Requirements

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
