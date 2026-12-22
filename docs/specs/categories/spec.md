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
