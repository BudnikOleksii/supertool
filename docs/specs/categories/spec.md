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
