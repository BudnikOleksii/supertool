# Categories

## Purpose

The income and expense categories of a signed-in user and their hierarchy. This file holds the requirements added by stories so far; the baseline requirements of the area are added by the ARCH-08 slice migrations.

## Requirements

### Requirement: A null category name is rejected

The system SHALL reject a `PATCH /api/v1/transaction-categories/:id` request whose `name` is `null` with status 400 and the code `VALIDATION_ERROR`, and SHALL leave the category unchanged.

#### Scenario: A null category name is rejected

- GIVEN a signed-in user with a category `"Flights"` under the parent `"Travel"`
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` for `"Flights"` with `name: null`
- THEN the response is 400 with the error code `VALIDATION_ERROR`
- AND a following `GET /api/v1/transaction-categories` still returns the category with the name `"Flights"` under `"Travel"`

### Requirement: A field left out of a category update keeps its stored value

The system SHALL leave the stored `name` or `parentId` of a category unchanged when the update request does not contain that field, and SHALL treat `parentId: null` as a move to the top level.

#### Scenario: Only the name is sent

- GIVEN a signed-in user with a category `"Flights"` under the parent `"Travel"`
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` for `"Flights"` with only `name: "Trains"`
- THEN the response is 200 with `name: "Trains"` and the parent `"Travel"`

#### Scenario: A null parent moves the category to the top level

- GIVEN a signed-in user with a category `"Flights"` under the parent `"Travel"`
- WHEN the user sends `PATCH /api/v1/transaction-categories/:id` for `"Flights"` with only `parentId: null`
- THEN the response is 200 with `name: "Flights"` and `parentId: null`

### Requirement: A failed read of the categories is not shown as an empty list

When the categories cannot be read for a reason other than an ended session, the system SHALL show the generic error message of the screen on the category list, on the forms that create and edit a category and on the forms that create and edit a transaction, and SHALL NOT show an empty list, an empty form or a redirect as if there were no categories. When the session has ended, the system SHALL redirect to sign-in.

#### Scenario: The category list cannot be read

- GIVEN a signed-in user with categories
- WHEN the read of the categories fails and the user opens the category list
- THEN the page shows the generic error message
- AND it does not show "No categories yet"

#### Scenario: A form that needs the categories cannot be filled

- GIVEN a signed-in user
- WHEN the read of the categories fails and the user opens the form of a category or a transaction
- THEN the page shows the generic error message instead of the form

#### Scenario: The session has ended

- GIVEN a user whose session has ended
- WHEN the user opens the category list
- THEN the user is on the sign-in page

### Requirement: An expired session on a category action is shown with a link to sign-in

When the session of the user ended before a category is created, changed or deleted, the system SHALL show a message that the session has expired with a link to sign-in, SHALL NOT leave the page by itself, and SHALL keep the typed values.

#### Scenario: The category form keeps the typed name

- GIVEN a user who typed the name of a new category and whose session ended after that
- WHEN the user submits the form
- THEN the form shows "Your session has expired. Sign in again to continue."
- AND the typed name is still in the field
- AND the link "Sign in" leads to the sign-in page

### Requirement: The category picker works with the keyboard

The category picker of the transaction form and of the transaction filters SHALL open on ArrowDown on its closed trigger, with the focus on the selected category or, without a selection, on the first option. In an open list the system SHALL move the focus with ArrowDown and ArrowUp from one end to the other, with Home and End to the first and the last option, and with typed characters to the next option whose name starts with them. A Space typed without a pause after another character SHALL be a character of the search and SHALL NOT select an option; at any other time Space SHALL select the option with the focus. ArrowRight and ArrowLeft SHALL move the focus between the main categories and the subcategories, and Escape SHALL close the picker. Except for that Space, none of these keys SHALL change the selected category.

#### Scenario: ArrowDown opens the closed picker

- GIVEN the picker is closed and the category "Groceries" of "Food" is selected
- WHEN the user presses ArrowDown on the trigger
- THEN the picker is open with the subcategories of "Food"
- AND the focus is on "Groceries"
- AND the selected category is still "Groceries"

#### Scenario: ArrowDown opens the picker without a selection

- GIVEN the picker is closed and no category is selected
- WHEN the user presses ArrowDown on the trigger
- THEN the picker is open and the focus is on the first option

#### Scenario: The arrows wrap at the ends of a list

- GIVEN the picker is open and the focus is on the last option of a list
- WHEN the user presses ArrowDown
- THEN the focus is on the first option of the same list
- AND ArrowUp moves it back to the last option

#### Scenario: Home and End go to the ends of a list

- GIVEN the picker is open and the focus is on an option
- WHEN the user presses End and then Home
- THEN the focus is on the last option and then on the first option of the same list

#### Scenario: Typing finds an option

- GIVEN the picker is open with the main categories "Food" and "Transport" and the focus is on "Food"
- WHEN the user types "t"
- THEN the focus is on "Transport" and its subcategories are shown

#### Scenario: Letters typed quickly are one search

- GIVEN the picker is open and the focus is in a list with "Groceries", "Cafe" and "Clothes"
- WHEN the user types "c" and "l" without a pause, and "g" after a pause
- THEN the focus is on "Clothes" and then on "Groceries"

#### Scenario: A Space inside a search is a character

- GIVEN the picker is open and the focus is in a list with "Eating home" and "Eating out"
- WHEN the user types "eating o" without a pause
- THEN the focus is on "Eating out"
- AND no category is selected by the Space

#### Scenario: A Space after a pause is not part of a search

- GIVEN the picker is open and the user typed "c" and then paused
- WHEN the user presses Space
- THEN the option with the focus is selected

#### Scenario: The arrows move between the two lists

- GIVEN the picker is open and the focus is on a subcategory of "Food"
- WHEN the user presses ArrowLeft and then ArrowRight
- THEN the focus is on "Food" in the list of main categories and then on the first option of its subcategories

#### Scenario: Escape closes the picker

- GIVEN the picker is open
- WHEN the user presses Escape
- THEN the picker is closed, the focus is on the trigger and the selected category is unchanged

### Requirement: The open category picker stays on the screen

The open category picker SHALL be aligned with the left edge of its trigger, and with the right edge when it would otherwise reach past the right edge of the screen.

#### Scenario: The picker does not fit to the right of the trigger

- GIVEN a trigger so close to the right edge of the screen that the open picker does not fit
- WHEN the user opens the picker
- THEN the picker is aligned with the right edge of the trigger
